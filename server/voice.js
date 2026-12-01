
import express from 'express';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';

const router = express.Router();
const runPowerShell = promisify(execFile);

const audioDirectory = path.join(
  process.cwd(),
  'server',
  'generated-audio'
);

const availableVoices = {
  narrator: 'Microsoft Zira Desktop',
  female: 'Microsoft Zira Desktop',
  male: 'Microsoft David Desktop'
};

router.use('/audio', express.static(audioDirectory));

router.post('/generate-voice', async (req, res) => {
  try {
    const { text, voice = 'narrator' } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({
        error: 'Please provide text for voice generation.'
      });
    }

    if (text.length > 5000) {
      return res.status(400).json({
        error: 'Text is too long. Maximum length is 5000 characters.'
      });
    }

    const voiceName = availableVoices[voice];

    if (!voiceName) {
      return res.status(400).json({
        error: 'Unsupported voice selection.'
      });
    }

    await fs.mkdir(audioDirectory, { recursive: true });

    const fileName = `${randomUUID()}.wav`;
    const filePath = path.join(audioDirectory, fileName);

    const encodedText = Buffer
      .from(text, 'utf16le')
      .toString('base64');

    const safePath = filePath.replace(/'/g, "''");
    const safeVoice = voiceName.replace(/'/g, "''");

    const script = `
      Add-Type -AssemblyName System.Speech

      $textBytes = [Convert]::FromBase64String('${encodedText}')
      $spokenText = [System.Text.Encoding]::Unicode.GetString($textBytes)

      $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer

      try {
        $synth.SelectVoice('${safeVoice}')
        $synth.SetOutputToWaveFile('${safePath}')
        $synth.Speak($spokenText)
      }
      finally {
        $synth.Dispose()
      }
    `;

    const encodedScript = Buffer
      .from(script, 'utf16le')
      .toString('base64');

    await runPowerShell(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-EncodedCommand',
        encodedScript
      ],
      {
        windowsHide: true,
        timeout: 60000
      }
    );

    const stats = await fs.stat(filePath);

    if (stats.size === 0) {
      throw new Error('Voice audio file is empty.');
    }

    res.json({
      success: true,
      audioUrl: `/api/audio/${fileName}`,
      voice: voiceName
    });

    console.log(`Voice audio generated: ${fileName}`);

  } catch (error) {
    console.error('Voice generation error:', error);

    res.status(500).json({
      error: error.message || 'Voice generation failed.'
    });
  }
});

export default router;
