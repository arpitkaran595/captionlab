const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const projectsDir = path.join(process.cwd(), 'data', 'projects');
const dirs = fs.readdirSync(projectsDir).filter(f => !f.startsWith('.') && fs.statSync(path.join(projectsDir, f)).isDirectory());

const probes = [];
for (const id of dirs) {
  const mp4Path = path.join(projectsDir, id, 'source.mp4');
  if (!fs.existsSync(mp4Path)) {
    probes.push({ id, status: 'NO_FILE' });
    continue;
  }
  try {
    const raw = execSync(
      `ffprobe -v error -select_streams v:0 -show_entries stream=width,height,avg_frame_rate:stream_tags=rotate -show_entries stream_side_data=rotation -of json "${mp4Path}"`,
      { encoding: 'utf-8' }
    );
    const parsed = JSON.parse(raw);
    const stream = parsed.streams?.[0] || {};
    let rot = 0;
    if (stream.tags && stream.tags.rotate) rot = parseInt(stream.tags.rotate, 10);
    if (stream.side_data_list) {
      const s = stream.side_data_list.find(x => x.rotation !== undefined);
      if (s) rot = parseInt(s.rotation, 10);
    }
    const width = stream.width || 0;
    const height = stream.height || 0;
    let effW = width;
    let effH = height;
    if (Math.abs(rot) === 90 || Math.abs(rot) === 270) {
      effW = height;
      effH = width;
    }
    const aspect = effH > effW ? '9:16' : (effH === effW ? '1:1' : '16:9');
    probes.push({
      id: id.slice(0, 8),
      width,
      height,
      rot,
      effW,
      effH,
      aspect,
      fps: stream.avg_frame_rate
    });
  } catch (e) {
    probes.push({ id: id.slice(0, 8), error: e.message });
  }
}
console.table(probes);
