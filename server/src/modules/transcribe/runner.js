const { spawn, execFile } = require('child_process');
const path = require('path');
const readline = require('readline');
const fs = require('fs');
const { PYTHON_PATH, PYTHON_DIR } = require('../../utils/paths');

/**
 * Queries python/vram_detect.py to detect GPU, VRAM, and recommended model/device.
 */
function getGpuAndVramInfo() {
  return new Promise((resolve) => {
    const scriptPath = path.join(PYTHON_DIR, 'vram_detect.py');
    execFile(PYTHON_PATH, [scriptPath], { timeout: 10000 }, (error, stdout, stderr) => {
      if (error) {
        return resolve({
          has_gpu: false,
          gpu_name: null,
          total_vram_gb: 0,
          free_vram_gb: 0,
          recommended_device: 'cpu',
          recommended_model: 'large-v3-turbo',
          recommended_compute_type: 'int8',
          message: 'Unable to query GPU info. Defaulting to CPU mode.',
          tier: 'cpu'
        });
      }

      try {
        const parsed = JSON.parse(stdout.trim());
        resolve(parsed);
      } catch (e) {
        resolve({
          has_gpu: false,
          gpu_name: null,
          total_vram_gb: 0,
          free_vram_gb: 0,
          recommended_device: 'cpu',
          recommended_model: 'large-v3-turbo',
          recommended_compute_type: 'int8',
          message: 'Failed to parse hardware detection output.',
          tier: 'cpu'
        });
      }
    });
  });
}

/**
 * Runs faster-whisper transcription via the Python worker.
 * 
 * @param {Object} options
 * @param {string} options.audioPath
 * @param {string} options.outputPath
 * @param {string} options.language - "hi", "en", or "auto"
 * @param {string} options.model - "large-v3-turbo", "medium", "small", etc., or "auto"
 * @param {string} options.device - "cuda", "cpu", or "auto"
 * @param {string} options.computeType - "float16", "int8_float16", "int8", or "auto"
 * @param {Function} onProgress - callback receiving progress events
 * @returns {Promise<Object>} resolved with final transcript data
 */
function runTranscription(options, onProgress) {
  return new Promise((resolve, reject) => {
    const {
      audioPath,
      outputPath,
      language = 'auto',
      model = 'auto',
      device = 'auto',
      computeType = 'auto',
      useGlossaryPrompt = true,
      initialPrompt = null
    } = options;

    const scriptPath = path.join(PYTHON_DIR, 'transcribe.py');
    const args = [
      scriptPath,
      '--audio', audioPath,
      '--output', outputPath,
      '--language', language,
      '--model', model,
      '--device', device,
      '--compute_type', computeType,
      '--use_glossary_prompt', String(useGlossaryPrompt !== false)
    ];

    if (initialPrompt && typeof initialPrompt === 'string') {
      args.push('--initial_prompt', initialPrompt);
    }

    const pyProcess = spawn(PYTHON_PATH, args, {
      env: { ...process.env, PYTHONUNBUFFERED: '1' }
    });

    let stdoutData = '';
    let stderrData = '';
    let lastErrorEvent = null;

    const rl = readline.createInterface({
      input: pyProcess.stdout,
      terminal: false
    });

    rl.on('line', (line) => {
      stdoutData += line + '\n';
      const trimmed = line.trim();
      if (!trimmed.startsWith('{')) return;

      try {
        const evt = JSON.parse(trimmed);
        if (evt.type === 'error') {
          lastErrorEvent = evt;
        }
        if (typeof onProgress === 'function') {
          onProgress(evt);
        }
      } catch (err) {
        // Not a JSON line, ignore
      }
    });

    pyProcess.stderr.on('data', (data) => {
      stderrData += data.toString();
    });

    pyProcess.on('error', (err) => {
      reject(new Error(`Failed to start Python transcription worker: ${err.message}`));
    });

    pyProcess.on('close', (code) => {
      if (code !== 0) {
        if (lastErrorEvent) {
          const customError = new Error(lastErrorEvent.error || 'Transcription failed');
          customError.code = lastErrorEvent.error_code;
          customError.details = lastErrorEvent.details;
          return reject(customError);
        }

        // Check for common CUDA OOM keywords in stderr
        const combined = (stderrData + ' ' + stdoutData).toLowerCase();
        if (combined.includes('out of memory') || combined.includes('cuda out of memory')) {
          const oomErr = new Error(
            'GPU out of memory: Not enough free VRAM on your NVIDIA GPU to run this transcription. Switch to CPU or select int8_float16 / a smaller model.'
          );
          oomErr.code = 'GPU_OOM';
          return reject(oomErr);
        }

        return reject(
          new Error(`Transcription worker exited with code ${code}. Stderr: ${stderrData || stdoutData}`)
        );
      }

      // Check if output JSON exists
      if (!fs.existsSync(outputPath)) {
        return reject(new Error('Transcription finished but result JSON file was not found.'));
      }

      try {
        const rawContent = fs.readFileSync(outputPath, 'utf-8');
        const transcriptJson = JSON.parse(rawContent);
        resolve(transcriptJson);
      } catch (parseErr) {
        reject(new Error(`Failed to parse transcript output JSON: ${parseErr.message}`));
      }
    });
  });
}

module.exports = {
  getGpuAndVramInfo,
  runTranscription
};
