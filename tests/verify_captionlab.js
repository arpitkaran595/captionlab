const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:3000';

async function runTests() {
  console.log('====================================================');
  console.log('Starting CaptionLab End-to-End Verification Suite');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  // Helper
  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  }

  // 1. Test Web Server Root / Frontend
  try {
    const res = await fetch(`${BASE_URL}/`);
    const text = await res.text();
    assert(res.status === 200 && text.includes('CaptionLab'), 'GET / serves React frontend SPA (200 OK)');
  } catch (e) {
    assert(false, `GET / failed: ${e.message}`);
  }

  // 2. Test Hardware Detection Endpoint
  try {
    const res = await fetch(`${BASE_URL}/api/hardware`);
    const data = await res.json();
    assert(data.success && data.hardware, 'GET /api/hardware returns hardware details');
    console.log(`       GPU: ${data.hardware.gpu_name || 'None'}`);
    console.log(`       VRAM: ${data.hardware.free_vram_gb} GB Free / ${data.hardware.total_vram_gb} GB Total`);
    console.log(`       Recommended: ${data.hardware.recommended_model} on ${data.hardware.recommended_device} (${data.hardware.recommended_compute_type})`);
  } catch (e) {
    assert(false, `GET /api/hardware failed: ${e.message}`);
  }

  // 3. Test Unsupported File Rejection
  try {
    const filePath = path.join(__dirname, 'test_unsupported.txt');
    const blob = new Blob([fs.readFileSync(filePath)], { type: 'text/plain' });
    const formData = new FormData();
    formData.append('video', blob, 'test_unsupported.txt');

    const res = await fetch(`${BASE_URL}/api/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    assert(res.status === 400 && data.errorCode === 'UNSUPPORTED_FORMAT', 'POST /api/upload rejects unsupported .txt file format with 400');
  } catch (e) {
    assert(false, `Unsupported file test failed: ${e.message}`);
  }

  // 4. Test No Audio Track Detection
  try {
    const filePath = path.join(__dirname, 'test_no_audio.mp4');
    const blob = new Blob([fs.readFileSync(filePath)], { type: 'video/mp4' });
    const formData = new FormData();
    formData.append('video', blob, 'test_no_audio.mp4');

    const res = await fetch(`${BASE_URL}/api/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    assert(res.status === 400 && data.errorCode === 'NO_AUDIO_TRACK', 'POST /api/upload rejects video with 0 audio tracks with NO_AUDIO_TRACK');
  } catch (e) {
    assert(false, `No audio test failed: ${e.message}`);
  }

  // 5. Test Successful Video Upload (with valid audio track)
  let testJobId = null;
  try {
    const filePath = path.join(__dirname, 'test_speech.mp4');
    const blob = new Blob([fs.readFileSync(filePath)], { type: 'video/mp4' });
    const formData = new FormData();
    formData.append('video', blob, 'test_speech.mp4');

    const res = await fetch(`${BASE_URL}/api/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    assert(res.status === 200 && data.jobId, `POST /api/upload accepts valid video with audio track (JobId: ${data.jobId})`);
    testJobId = data.jobId;
  } catch (e) {
    assert(false, `Valid video upload failed: ${e.message}`);
  }

  // 6. Test Start Transcription
  if (testJobId) {
    try {
      const res = await fetch(`${BASE_URL}/api/transcribe/${testJobId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: 'auto',
          model: 'auto',
          device: 'auto'
        })
      });
      const data = await res.json();
      assert(res.status === 200 && data.success, `POST /api/transcribe/${testJobId} begins background worker`);

      // Poll until completed
      console.log('       Awaiting transcription completion...');
      let completed = false;
      let attempts = 0;
      let finalJob = null;

      while (!completed && attempts < 30) {
        await new Promise((r) => setTimeout(r, 2000));
        attempts++;
        const pollRes = await fetch(`${BASE_URL}/api/jobs/${testJobId}`);
        const pollData = await pollRes.json();

        process.stdout.write(`       [${pollData.progress}%] Stage: ${pollData.stage}\r`);

        if (pollData.status === 'completed') {
          completed = true;
          finalJob = pollData;
          console.log('\n');
          break;
        } else if (pollData.status === 'error') {
          console.log('\n');
          throw new Error(`Job failed with error: ${pollData.error}`);
        }
      }

      assert(completed, `Transcription finished successfully with ${finalJob?.result?.words?.length || 0} words extracted`);

      // 7. Test Export Endpoints
      // A. SRT Segment
      const srtSegRes = await fetch(`${BASE_URL}/api/export/${testJobId}/srt-segment`);
      const srtSegText = await srtSegRes.text();
      assert(srtSegRes.status === 200 && srtSegText.includes('-->'), 'GET /api/export/:jobId/srt-segment returns valid SRT timing blocks');

      // B. SRT Word-Level (one word per cue)
      const srtWordRes = await fetch(`${BASE_URL}/api/export/${testJobId}/srt-word`);
      const srtWordText = await srtWordRes.text();
      assert(srtWordRes.status === 200 && srtWordText.includes('-->'), 'GET /api/export/:jobId/srt-word returns valid word-level SRT cues');

      // C. TXT
      const txtRes = await fetch(`${BASE_URL}/api/export/${testJobId}/txt`);
      const txtText = await txtRes.text();
      assert(txtRes.status === 200 && txtText.length > 10, 'GET /api/export/:jobId/txt returns clean plaintext transcript');

      // D. JSON (single source of truth)
      const jsonRes = await fetch(`${BASE_URL}/api/export/${testJobId}/json`);
      const jsonData = await jsonRes.json();
      assert(
        jsonRes.status === 200 &&
        Array.isArray(jsonData.words) &&
        Array.isArray(jsonData.segments) &&
        jsonData.metadata,
        'GET /api/export/:jobId/json returns complete master schema with words, segments & metadata'
      );

    } catch (e) {
      assert(false, `Transcription pipeline failed: ${e.message}`);
    }
  }

  console.log('\n====================================================');
  console.log(`Verification Complete: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
