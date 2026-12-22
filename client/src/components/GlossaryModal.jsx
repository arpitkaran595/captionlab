import React, { useState } from 'react';

const COMMON_WORDS_SET = new Set([
  'है', 'था', 'थी', 'थे', 'हैं', 'हो', 'कर', 'रहा', 'रही', 'रहे',
  'और', 'का', 'के', 'की', 'को', 'में', 'से', 'पर', 'ने', 'तो', 'ही', 'भी',
  'बात', 'बस', 'ना', 'नहीं', 'yeh', 'hai', 'aur', 'ke', 'ki', 'ko'
]);

function validateRule(f, t) {
  if (f.toLowerCase() === t.toLowerCase()) {
    return { valid: false, error: `Rejected: 'From' ("${f}") and 'To' ("${t}") cannot be identical.` };
  }
  let warning = null;
  const chars = Array.from(f);
  if (chars.length === 1) {
    warning = `Warning: "${f}" is a single character. Global whole-word replacement may alter unintended words.`;
  } else if (COMMON_WORDS_SET.has(f.toLowerCase())) {
    warning = `Warning: "${f}" is a very common word. Global rule may alter unintended contexts (e.g. "ये बात wife को").`;
  }
  return { valid: true, warning };
}

export default function GlossaryModal({
  isOpen,
  onClose,
  glossary = [],
  onSaveGlossary,
  onApplyGlossary
}) {
  const [newFrom, setNewFrom] = useState('');
  const [newTo, setNewTo] = useState('');
  const [editingIndex, setEditingIndex] = useState(null);
  const [editFrom, setEditFrom] = useState('');
  const [editTo, setEditTo] = useState('');
  const [statusMessage, setStatusMessage] = useState(null);

  if (!isOpen) return null;

  const handleAddPair = (e) => {
    e && e.preventDefault();
    const f = newFrom.trim();
    const t = newTo.trim();
    if (!f || !t) return;

    const check = validateRule(f, t);
    if (!check.valid) {
      setStatusMessage({ type: 'error', text: check.error });
      return;
    }

    // Check duplicate
    const existingIdx = glossary.findIndex(
      (item) => item.from.toLowerCase() === f.toLowerCase()
    );
    let updated;
    if (existingIdx >= 0) {
      updated = [...glossary];
      updated[existingIdx] = { from: f, to: t };
    } else {
      updated = [...glossary, { from: f, to: t }];
    }

    onSaveGlossary(updated);
    setNewFrom('');
    setNewTo('');
    if (check.warning) {
      setStatusMessage({ type: 'warning', text: `Added rule "${f}" → "${t}". ${check.warning}` });
      setTimeout(() => setStatusMessage(null), 6000);
    } else {
      setStatusMessage({ type: 'info', text: `Added rule: "${f}" → "${t}"` });
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const handleDeletePair = (idx) => {
    const item = glossary[idx];
    const updated = glossary.filter((_, i) => i !== idx);
    onSaveGlossary(updated);
    setStatusMessage({ type: 'info', text: `Removed rule: "${item.from}"` });
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleStartEdit = (idx) => {
    setEditingIndex(idx);
    setEditFrom(glossary[idx].from);
    setEditTo(glossary[idx].to);
  };

  const handleSaveEdit = (idx) => {
    const f = editFrom.trim();
    const t = editTo.trim();
    if (!f || !t) return;

    const check = validateRule(f, t);
    if (!check.valid) {
      setStatusMessage({ type: 'error', text: check.error });
      return;
    }

    const updated = [...glossary];
    updated[idx] = { from: f, to: t };
    onSaveGlossary(updated);
    setEditingIndex(null);
    if (check.warning) {
      setStatusMessage({ type: 'warning', text: `Updated rule "${f}" → "${t}". ${check.warning}` });
      setTimeout(() => setStatusMessage(null), 6000);
    } else {
      setStatusMessage({ type: 'info', text: `Updated rule to: "${f}" → "${t}"` });
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const handleExportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(glossary, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', 'glossary.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setStatusMessage('Exported glossary.json');
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleImportJson = (e) => {
    const fileReader = new FileReader();
    if (!e.target.files || e.target.files.length === 0) return;
    fileReader.readAsText(e.target.files[0], 'UTF-8');
    fileReader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (Array.isArray(parsed)) {
          const valid = parsed
            .filter((p) => p && typeof p.from === 'string' && typeof p.to === 'string')
            .map((p) => ({ from: p.from.trim(), to: p.to.trim() }))
            .filter((p) => p.from && p.to);

          // Merge with current glossary
          const mergedMap = new Map();
          glossary.forEach((item) => mergedMap.set(item.from.toLowerCase(), item));
          valid.forEach((item) => mergedMap.set(item.from.toLowerCase(), item));
          const updated = Array.from(mergedMap.values());

          onSaveGlossary(updated);
          setStatusMessage(`Imported ${valid.length} rules successfully.`);
          setTimeout(() => setStatusMessage(null), 3000);
        }
      } catch (err) {
        alert('Invalid JSON file format.');
      }
    };
  };

  const handleApplyToTranscript = () => {
    const count = onApplyGlossary();
    setStatusMessage(`Applied glossary: ${count} ${count === 1 ? 'replacement' : 'replacements'} made.`);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  return (
    <div
      className="modal-backdrop glossary-modal"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(2px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '16px'
      }}
    >
      <div
        className="card-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '560px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
          border: '1px solid #3b82f6',
          borderRadius: '10px',
          background: '#111726',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Header */}
        <div className="card-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="card-title" style={{ fontSize: '13px' }}>Personal Glossary</span>
            <span className="upload-file-badge" style={{ fontSize: '9px', padding: '1px 6px', color: '#60a5fa' }}>
              {glossary.length} rules (data/glossary.json)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-control btn-secondary"
            style={{ padding: '2px 8px', fontSize: '12px' }}
          >
            ✕
          </button>
        </div>

        <div className="card-body" style={{ padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Status Alert Banner */}
          {statusMessage && (
            <div
              className={`glossary-status-alert ${typeof statusMessage === 'object' ? statusMessage.type : 'info'}`}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '11px',
                background:
                  typeof statusMessage === 'object' && statusMessage.type === 'error'
                    ? 'rgba(239, 68, 68, 0.18)'
                    : typeof statusMessage === 'object' && statusMessage.type === 'warning'
                    ? 'rgba(245, 158, 11, 0.18)'
                    : 'rgba(59, 130, 246, 0.15)',
                border:
                  typeof statusMessage === 'object' && statusMessage.type === 'error'
                    ? '1px solid rgba(239, 68, 68, 0.5)'
                    : typeof statusMessage === 'object' && statusMessage.type === 'warning'
                    ? '1px solid rgba(245, 158, 11, 0.5)'
                    : '1px solid rgba(59, 130, 246, 0.4)',
                color:
                  typeof statusMessage === 'object' && statusMessage.type === 'error'
                    ? '#fca5a5'
                    : typeof statusMessage === 'object' && statusMessage.type === 'warning'
                    ? '#fde68a'
                    : '#93c5fd'
              }}
            >
              {typeof statusMessage === 'string' ? statusMessage : statusMessage.text}
            </div>
          )}

          {/* Top Actions: Apply & Import/Export */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleApplyToTranscript}
              className="btn-control btn-primary"
              style={{ padding: '6px 14px', fontSize: '11px', fontWeight: 600 }}
              title="Run all glossary rules against current transcript words (whole-word, keeps timings, with undo)"
            >
              ⚡ Apply Glossary to Transcript
            </button>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={handleExportJson}
                className="btn-control btn-secondary"
                style={{ padding: '4px 8px', fontSize: '11px' }}
                title="Download glossary.json"
              >
                Export JSON
              </button>

              <label
                className="btn-control btn-secondary"
                style={{ padding: '4px 8px', fontSize: '11px', cursor: 'pointer', margin: 0 }}
                title="Import rules from JSON file"
              >
                Import JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          {/* Add New Rule Form */}
          <form
            onSubmit={handleAddPair}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              padding: '10px 12px',
              background: '#0d1320',
              border: '1px solid #222d45',
              borderRadius: '6px'
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 600, color: '#cbd5e1' }}>
              Add New Auto-Correction Rule:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr auto', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                value={newFrom}
                onChange={(e) => setNewFrom(e.target.value)}
                placeholder="From (e.g. जादा)"
                className="form-input"
                style={{ fontSize: '12px', padding: '6px 8px' }}
              />
              <span style={{ color: '#64748b', fontSize: '14px' }}>→</span>
              <input
                type="text"
                value={newTo}
                onChange={(e) => setNewTo(e.target.value)}
                placeholder="To (e.g. ज़्यादा)"
                className="form-input"
                style={{ fontSize: '12px', padding: '6px 8px' }}
              />
              <button
                type="submit"
                disabled={!newFrom.trim() || !newTo.trim()}
                className="btn-control btn-primary"
                style={{ padding: '6px 12px', fontSize: '11px', whiteSpace: 'nowrap' }}
              >
                + Add Rule
              </button>
            </div>
          </form>

          {/* Rules Table */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
              <span>Existing Rules (shared across all videos):</span>
              <span style={{ fontSize: '10px', color: '#64748b' }}>Target words passed into initial_prompt</span>
            </div>

            <div
              style={{
                maxHeight: '260px',
                overflowY: 'auto',
                background: '#0d1320',
                border: '1px solid #222d45',
                borderRadius: '6px'
              }}
            >
              {glossary.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', fontSize: '11px', color: '#64748b' }}>
                  No rules in glossary yet. Add one above or check "Remember this fix" when editing words.
                </div>
              ) : (
                <table className="console-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>#</th>
                      <th>Misspelling / Variant (From)</th>
                      <th style={{ width: '30px' }}></th>
                      <th>Correction (To)</th>
                      <th style={{ width: '90px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {glossary.map((item, idx) => {
                      const isEditing = editingIndex === idx;
                      return (
                        <tr key={idx}>
                          <td style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace' }}>
                            {idx + 1}
                          </td>
                          <td>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editFrom}
                                onChange={(e) => setEditFrom(e.target.value)}
                                className="form-input"
                                style={{ fontSize: '12px', padding: '2px 6px' }}
                              />
                            ) : (
                              <span style={{ color: '#f87171', fontWeight: 500 }}>{item.from}</span>
                            )}
                          </td>
                          <td style={{ color: '#64748b', textAlign: 'center' }}>→</td>
                          <td>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editTo}
                                onChange={(e) => setEditTo(e.target.value)}
                                className="form-input"
                                style={{ fontSize: '12px', padding: '2px 6px' }}
                              />
                            ) : (
                              <strong style={{ color: '#34d399' }}>{item.to}</strong>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {isEditing ? (
                              <div style={{ display: 'flex', gap: '4px', justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(idx)}
                                  className="btn-control btn-primary"
                                  style={{ padding: '2px 6px', fontSize: '10px' }}
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingIndex(null)}
                                  className="btn-control btn-secondary"
                                  style={{ padding: '2px 6px', fontSize: '10px' }}
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <div style={{ display: 'flex', gap: '4px', justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(idx)}
                                  className="btn-control btn-secondary"
                                  style={{ padding: '2px 6px', fontSize: '10px' }}
                                  title="Edit rule"
                                >
                                  ✎
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePair(idx)}
                                  className="btn-control btn-danger"
                                  style={{ padding: '2px 6px', fontSize: '10px' }}
                                  title="Delete rule"
                                >
                                  🗑
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
