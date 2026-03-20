const express = require('express');
const multer = require('multer');
const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Directories
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const OUTPUTS_DIR = path.join(__dirname, 'outputs');

if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);
if (!fs.existsSync(OUTPUTS_DIR)) fs.mkdirSync(OUTPUTS_DIR);

// Multer storage
const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2GB limit
});

app.use(express.static(path.join(__dirname, 'public')));

// Merge endpoint
app.post('/merge', upload.fields([
  { name: 'video', maxCount: 1 },
  { name: 'audio', maxCount: 1 }
]), (req, res) => {
  const videoFile = req.files?.video?.[0];
  const audioFile = req.files?.audio?.[0];

  if (!videoFile || !audioFile) {
    return res.status(400).json({ error: 'Both video and audio files are required.' });
  }

  const {
    volume = '1.0',
    origVolume = '1.0',
    audioOffset = '0',
    trimStart = '0',
    trimEnd = '',
    keepOriginalAudio = 'false'
  } = req.body;

  const outputName = `output-${Date.now()}.mp4`;
  const outputPath = path.join(OUTPUTS_DIR, outputName);

  const vol = parseFloat(volume) || 1.0;
  const origVol = parseFloat(origVolume) || 1.0;
  const offset = parseFloat(audioOffset) || 0;
  const tStart = parseFloat(trimStart) || 0;
  const tEnd = trimEnd ? parseFloat(trimEnd) : null;
  const keepOrig = keepOriginalAudio === 'true';

  let cmd = ffmpeg();

  cmd.input(videoFile.path);
  cmd.input(audioFile.path);

  // Build filter complex
  let filterParts = [];
  let audioMap;

  // Delay new audio track if offset > 0
  if (offset > 0) {
    filterParts.push(`[1:a]adelay=${Math.round(offset * 1000)}|${Math.round(offset * 1000)}[delayedAudio]`);
    filterParts.push(`[delayedAudio]volume=${vol}[newAudio]`);
  } else {
    filterParts.push(`[1:a]volume=${vol}[newAudio]`);
  }

  if (keepOrig) {
    // Apply volume to original audio, then mix with new audio
    filterParts.push(`[0:a]volume=${origVol}[origAudio]`);
    filterParts.push(`[origAudio][newAudio]amix=inputs=2:duration=longest[mixedAudio]`);
    audioMap = '[mixedAudio]';
  } else {
    audioMap = '[newAudio]';
  }

  cmd.complexFilter(filterParts.join(';'));

  // Map video and audio
  cmd.outputOptions([
    '-map', '0:v',
    '-map', audioMap,
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-shortest'
  ]);

  // Trim
  if (tStart > 0) {
    cmd.outputOptions(['-ss', tStart.toString()]);
  }
  if (tEnd !== null) {
    cmd.outputOptions(['-to', tEnd.toString()]);
  }

  cmd.output(outputPath);

  cmd.on('start', (cmdLine) => {
    console.log('FFmpeg command:', cmdLine);
  });

  cmd.on('end', () => {
    // Send file then clean up uploads
    res.download(outputPath, 'merged-output.mp4', (err) => {
      if (err) console.error('Download error:', err);
      // Cleanup
      fs.unlink(videoFile.path, () => {});
      fs.unlink(audioFile.path, () => {});
      setTimeout(() => fs.unlink(outputPath, () => {}), 60000); // delete output after 1 min
    });
  });

  cmd.on('error', (err) => {
    console.error('FFmpeg error:', err.message);
    fs.unlink(videoFile.path, () => {});
    fs.unlink(audioFile.path, () => {});
    res.status(500).json({ error: 'Processing failed: ' + err.message });
  });

  cmd.run();
});

// Check if ffmpeg is available
ffmpeg.getAvailableFormats((err) => {
  if (err) {
    console.warn('WARNING: ffmpeg not found in PATH. Please install ffmpeg: https://ffmpeg.org/download.html');
  } else {
    console.log('ffmpeg is available.');
  }
});

app.listen(PORT, () => {
  console.log(`Video Audio Merger running at http://localhost:${PORT}`);
});
