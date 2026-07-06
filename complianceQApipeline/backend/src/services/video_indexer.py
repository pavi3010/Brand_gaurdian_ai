import os
import time
import logging
import requests
import yt_dlp
from azure.identity import DefaultAzureCredential

logger = logging.getLogger("video-indexer")

# Max retries for transient network failures (DNS, timeouts, etc.)
MAX_RETRIES = 5
RETRY_BACKOFF_BASE = 10  # seconds

class VideoIndexerService:
    def __init__(self):
        self.account_id = os.getenv("AZURE_VI_ACCOUNT_ID")
        self.location = os.getenv("AZURE_VI_LOCATION")
        self.subscription_id = os.getenv("AZURE_SUBSCRIPTION_ID")
        self.resource_group = os.getenv("AZURE_RESOURCE_GROUP")
        self.vi_name = os.getenv("AZURE_VI_NAME", "project-brand-guardian-001")
        self.credential = DefaultAzureCredential()

    def get_access_token(self):
        """Generates an ARM Access Token with retry for transient failures."""
        for attempt in range(1, MAX_RETRIES + 1):
            try:
                token_object = self.credential.get_token("https://management.azure.com/.default")
                return token_object.token
            except Exception as e:
                logger.warning(f"ARM token attempt {attempt}/{MAX_RETRIES} failed: {e}")
                if attempt == MAX_RETRIES:
                    logger.error("Failed to get Azure Token after all retries.")
                    raise
                time.sleep(RETRY_BACKOFF_BASE * attempt)

    def get_account_token(self, arm_access_token):
        """Exchanges ARM token for Video Indexer Account Token with retry."""
        url = (
            f"https://management.azure.com/subscriptions/{self.subscription_id}"
            f"/resourceGroups/{self.resource_group}"
            f"/providers/Microsoft.VideoIndexer/accounts/{self.vi_name}"
            f"/generateAccessToken?api-version=2024-01-01"
        )
        headers = {"Authorization": f"Bearer {arm_access_token}"}
        payload = {"permissionType": "Contributor", "scope": "Account"}

        for attempt in range(1, MAX_RETRIES + 1):
            try:
                response = requests.post(url, headers=headers, json=payload, timeout=30)
                if response.status_code == 200:
                    return response.json().get("accessToken")
                logger.warning(f"VI token attempt {attempt}: HTTP {response.status_code}")
            except requests.exceptions.RequestException as e:
                logger.warning(f"VI token attempt {attempt}/{MAX_RETRIES} network error: {e}")

            if attempt == MAX_RETRIES:
                raise Exception("Failed to get VI Account Token after all retries.")
            time.sleep(RETRY_BACKOFF_BASE * attempt)

    # --- FUNCTION: Download from YouTube (with cookie-based auth) ---
    def download_youtube_video(self, url, output_path="temp_video.mp4"):
        """
        Downloads a YouTube video to a local file.
        Uses browser cookies to bypass YouTube's bot detection.
        Falls back through: Chrome → Edge → No cookies.
        """
        logger.info(f"Downloading YouTube video: {url}")

        # Remove any previous partial download
        if os.path.exists(output_path):
            os.remove(output_path)

        # Base options shared across all attempts
        base_opts = {
            'format': 'best[ext=mp4]/best',
            'outtmpl': output_path,
            'quiet': False,
            'no_warnings': False,
            'extractor_args': {'youtube': {'player_client': ['android', 'web']}},
            'http_headers': {
                'User-Agent': (
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
                    'AppleWebKit/537.36 (KHTML, like Gecko) '
                    'Chrome/131.0.0.0 Safari/537.36'
                )
            },
        }

        # Try multiple cookie sources in order of preference
        cookie_strategies = [
            ('chrome',  'Chrome browser cookies'),
            ('edge',    'Edge browser cookies'),
            (None,      'no browser cookies'),
        ]

        last_error = None
        for browser, label in cookie_strategies:
            opts = {**base_opts}
            if browser:
                opts['cookiesfrombrowser'] = (browser,)

            logger.info(f"Attempt: downloading with {label}...")
            try:
                with yt_dlp.YoutubeDL(opts) as ydl:
                    ydl.download([url])
                logger.info("Download complete.")
                return output_path
            except Exception as e:
                last_error = e
                logger.warning(f"Download with {label} failed: {e}")
                # Clean up partial file before retrying
                if os.path.exists(output_path):
                    os.remove(output_path)

        raise Exception(
            f"YouTube Download Failed after all attempts. Last error: {last_error}"
        )

    # --- UPDATED FUNCTION: Upload Local File ---
    def upload_video(self, video_path, video_name):
        """Uploads a LOCAL FILE to Azure Video Indexer."""
        arm_token = self.get_access_token()
        vi_token = self.get_account_token(arm_token)

        api_url = f"https://api.videoindexer.ai/{self.location}/Accounts/{self.account_id}/Videos"
        
        params = {
            "accessToken": vi_token,
            "name": video_name,
            "privacy": "Private",
            "indexingPreset": "Default",
            # We removed "videoUrl" because we are sending a file payload instead
        }
        
        logger.info(f"Uploading file {video_path} to Azure...")
        
        # Open the file in binary mode and stream it to Azure
        with open(video_path, 'rb') as video_file:
            files = {'file': video_file}
            response = requests.post(api_url, params=params, files=files)
        
        if response.status_code != 200:
            raise Exception(f"Azure Upload Failed: {response.text}")
            
        return response.json().get("id")

    def wait_for_processing(self, video_id, poll_interval=30, max_wait_minutes=15):
        """
        Polls Azure VI status until processing is complete.
        Resilient to transient network failures (DNS, timeouts).
        """
        logger.info(f"Waiting for video {video_id} to process (max {max_wait_minutes} min)...")
        deadline = time.time() + (max_wait_minutes * 60)
        consecutive_errors = 0

        while time.time() < deadline:
            try:
                arm_token = self.get_access_token()
                vi_token = self.get_account_token(arm_token)

                url = (
                    f"https://api.videoindexer.ai/{self.location}"
                    f"/Accounts/{self.account_id}/Videos/{video_id}/Index"
                )
                params = {"accessToken": vi_token}
                response = requests.get(url, params=params, timeout=30)
                data = response.json()

                state = data.get("state")
                consecutive_errors = 0  # reset on success

                if state == "Processed":
                    logger.info("Video processing complete!")
                    return data
                elif state == "Failed":
                    raise Exception("Video Indexing Failed in Azure.")
                elif state == "Quarantined":
                    raise Exception("Video Quarantined (Copyright/Content Policy Violation).")

                logger.info(f"Status: {state}... waiting {poll_interval}s")

            except (requests.exceptions.RequestException, OSError) as e:
                # Transient network errors — retry instead of crashing
                consecutive_errors += 1
                logger.warning(
                    f"Network error during polling (attempt {consecutive_errors}): {e}"
                )
                if consecutive_errors >= MAX_RETRIES:
                    raise Exception(
                        f"Polling failed after {MAX_RETRIES} consecutive network errors: {e}"
                    )
                # Wait a bit longer on network errors
                time.sleep(poll_interval * 2)
                continue

            time.sleep(poll_interval)

        raise Exception(f"Video processing timed out after {max_wait_minutes} minutes.")

    def extract_data(self, vi_json):
        """Parses the JSON into our State format."""
        transcript_lines = []
        for v in vi_json.get("videos", []):
            for insight in v.get("insights", {}).get("transcript", []):
                transcript_lines.append(insight.get("text"))
        
        ocr_lines = []
        for v in vi_json.get("videos", []):
            for insight in v.get("insights", {}).get("ocr", []):
                ocr_lines.append(insight.get("text"))
                
        return {
            "transcript": " ".join(transcript_lines),
            "ocr_text": ocr_lines,
            "video_metadata": {
                "duration": vi_json.get("summarizedInsights", {}).get("duration", {}).get("seconds"),
                "platform": "youtube"
            }
        }