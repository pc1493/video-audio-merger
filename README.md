# Video + Audio Merger

A localhost web app to merge a video file and an audio file using ffmpeg, with fine-tuned controls.

## Features

- Upload any video + audio file
- Adjust **audio volume** (0–200%)
- Set **audio start offset** (delay the audio track)
- **Trim** the output video (set start/end time)
- Option to **keep original video audio** (mix instead of replace)
- Download merged output as `.mp4`

## Requirements

- [Node.js](https://nodejs.org/) v16+
- [ffmpeg](https://ffmpeg.org/download.html) installed and available in your PATH

### Install ffmpeg

**Windows:** Download from https://ffmpeg.org/download.html and add to PATH, or use:
```
winget install ffmpeg
```

**macOS:**
```
brew install ffmpeg
```

**Linux:**
```
sudo apt install ffmpeg
```

## Setup

```bash
npm install
npm start
```

Then open http://localhost:3000 in your browser.

## Dev mode (auto-restart)

```bash
npm run dev
```
