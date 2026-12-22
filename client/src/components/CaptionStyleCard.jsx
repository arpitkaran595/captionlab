import React, { useState, useEffect, useRef } from 'react';
import ObscuraSelect from './ObscuraSelect';
import ObscuraColorControl from './ObscuraColorControl';

export default function CaptionStyleCard({ styleSettings, setStyleSettings }) {
  const [presets, setPresets] = useState([]);
  const [fontsData, setFontsData] = useState({ bundled: [], uploaded: [] });
  const [systemFonts, setSystemFonts] = useState([]);
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [presetNotice, setPresetNotice] = useState(null);
  const [uploadNotice, setUploadNotice] = useState(null);
  const [isUploadingFont, setIsUploadingFont] = useState(false);

  const fileInputRef = useRef(null);

  // Load presets and fonts on mount
  useEffect(() => {
    fetchPresets();
    fetchFonts();
  }, []);

  const fetchPresets = async () => {
    try {
      const res = await fetch('/api/presets');
      const data = await res.json();
      if (data.success && Array.isArray(data.presets)) {
        setPresets(data.presets);
      }
    } catch (e) {
      console.error('Failed to load presets:', e);
    }
  };

  const fetchFonts = async () => {
    try {
      const res = await fetch('/api/fonts');
      const data = await res.json();
      if (data.success && data.fonts) {
        setFontsData(data.fonts);
      }
    } catch (e) {
      console.error('Failed to load fonts:', e);
    }

    try {
      const sysRes = await fetch('/api/fonts/system');
      const sysData = await sysRes.json();
      if (sysData.success && Array.isArray(sysData.systemFonts)) {
        setSystemFonts(sysData.systemFonts);
      }
    } catch (e) {
      console.error('Failed to load system fonts:', e);
    }
  };

  const updateSetting = (key, value) => {
    setStyleSettings((prev) => ({
      ...prev,
      [key]: value
    }));
  };

  const applyPreset = (presetObj) => {
    setStyleSettings((prev) => ({
      ...prev,
      preset: presetObj.id,
      fontFamily: presetObj.fontFamily || prev.fontFamily,
      fontSizePercent: presetObj.fontSizePercent !== undefined ? presetObj.fontSizePercent : prev.fontSizePercent,
      textAlign: presetObj.textAlign || prev.textAlign,
      position: presetObj.position || prev.position,
      verticalOffset: presetObj.verticalOffset !== undefined ? presetObj.verticalOffset : 0,
      textColor: presetObj.textColor || prev.textColor,
      highlightColor: presetObj.highlightColor || prev.highlightColor,
      stroke: presetObj.stroke !== undefined ? presetObj.stroke : prev.stroke,
      hasStroke: presetObj.stroke !== undefined ? presetObj.stroke : prev.stroke,
      strokeColor: presetObj.strokeColor || prev.strokeColor,
      strokeWidth: presetObj.strokeWidth !== undefined ? presetObj.strokeWidth : prev.strokeWidth,
      backgroundBox: presetObj.backgroundBox !== undefined ? presetObj.backgroundBox : false,
      backgroundColor: presetObj.backgroundColor || '#000000',
      backgroundOpacity: presetObj.backgroundOpacity !== undefined ? presetObj.backgroundOpacity : 0.7,
      backgroundPadding: presetObj.backgroundPadding !== undefined ? presetObj.backgroundPadding : 12,
      borderRadius: presetObj.borderRadius !== undefined ? presetObj.borderRadius : 8,
      lineSpacing: presetObj.lineSpacing !== undefined ? presetObj.lineSpacing : 1.35,
      uppercase: Boolean(presetObj.uppercase),
      animation: presetObj.animation || 'none',
      animationSpeed: presetObj.animationSpeed || 'normal'
    }));
  };

  const handleSavePreset = async (e) => {
    e.preventDefault();
    const name = newPresetName.trim();
    if (!name) return;

    try {
      const res = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...styleSettings,
          name
        })
      });
      const data = await res.json();
      if (data.success) {
        setPresetNotice({ type: 'success', message: data.message || `Preset "${name}" saved!` });
        setIsSavingPreset(false);
        setNewPresetName('');
        await fetchPresets();
        if (data.preset) {
          updateSetting('preset', data.preset.id);
        }
      } else {
        setPresetNotice({ type: 'error', message: data.error || 'Failed to save preset' });
      }
    } catch (err) {
      setPresetNotice({ type: 'error', message: err.message });
    }
    setTimeout(() => setPresetNotice(null), 4000);
  };

  const handleDeletePreset = async (presetId, presetName) => {
    if (!window.confirm(`Delete custom preset "${presetName}"?`)) return;
    try {
      const res = await fetch(`/api/presets/${encodeURIComponent(presetId)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setPresetNotice({ type: 'success', message: `Preset deleted.` });
        await fetchPresets();
        updateSetting('preset', 'clean-white');
      } else {
        setPresetNotice({ type: 'error', message: data.error || 'Failed to delete' });
      }
    } catch (err) {
      setPresetNotice({ type: 'error', message: err.message });
    }
    setTimeout(() => setPresetNotice(null), 4000);
  };

  const handleFontUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingFont(true);
    setUploadNotice(null);

    const formData = new FormData();
    formData.append('fontFile', file);

    try {
      const res = await fetch('/api/fonts/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success && data.font) {
        setUploadNotice({
          type: 'success',
          message: data.message
        });
        await fetchFonts();
        updateSetting('fontFamily', data.font.name);

        // Inject dynamic @font-face for live preview
        const fontFaceRule = `@font-face { font-family: '${data.font.name}'; src: url('/fonts/${data.font.file}') format('${data.font.format || 'truetype'}'); }`;
        const styleEl = document.createElement('style');
        styleEl.textContent = fontFaceRule;
        document.head.appendChild(styleEl);
      } else {
        setUploadNotice({ type: 'error', message: data.error || 'Font upload failed' });
      }
    } catch (err) {
      setUploadNotice({ type: 'error', message: err.message });
    } finally {
      setIsUploadingFont(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => setUploadNotice(null), 6000);
    }
  };

  const currentFontFamily = styleSettings.fontFamily || 'Noto Sans Devanagari';
  const allKnownFonts = [
    ...(fontsData.bundled || []),
    ...(fontsData.uploaded || [])
  ];
  const matchedFont = allKnownFonts.find((f) => f.id === currentFontFamily || f.name === currentFontFamily);
  const isDevanagariSupported = matchedFont ? matchedFont.hasDevanagari : false;

  const activePresetId = styleSettings.preset || 'bold-yellow';
  const activePresetObj = presets.find((p) => p.id === activePresetId);

  return (
    <div
      className="card-panel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        background: 'transparent',
        border: 'none',
        boxShadow: 'none'
      }}
    >
        {/* Presets Section */}
        <div className="obscura-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <label className="settings-field-label" style={{ margin: 0 }}>
              Style Presets
            </label>
            <button
              type="button"
              onClick={() => setIsSavingPreset(!isSavingPreset)}
              className="tactile-btn"
              style={{ fontSize: '11px', height: '28px', padding: '0 10px' }}
            >
              {isSavingPreset ? 'Cancel' : '+ Save As Preset'}
            </button>
          </div>

          {isSavingPreset && (
            <form onSubmit={handleSavePreset} style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
              <input
                type="text"
                placeholder="New preset name..."
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                className="settings-input"
                style={{ flex: 1, fontSize: '11px', padding: '4px 8px' }}
                autoFocus
              />
              <button
                type="submit"
                disabled={!newPresetName.trim()}
                className="btn-control btn-primary"
                style={{ fontSize: '11px', padding: '4px 12px' }}
              >
                Save
              </button>
            </form>
          )}

          {presetNotice && (
            <div
              style={{
                fontSize: '10px',
                padding: '4px 8px',
                borderRadius: '4px',
                marginBottom: '6px',
                backgroundColor: presetNotice.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                color: presetNotice.type === 'success' ? '#10b981' : '#ef4444'
              }}
            >
              {presetNotice.message}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '6px' }}>
            {[
              ...presets,
              {
                id: 'cinema-box',
                name: 'Cinema Box',
                isBuiltIn: true,
                fontFamily: 'Inter',
                fontSizePercent: 4.8,
                textColor: '#f6f2ea',
                highlightColor: '#ff5c35',
                stroke: false,
                backgroundBox: true,
                backgroundColor: '#09090b',
                backgroundOpacity: 0.78,
                backgroundPadding: 10,
                borderRadius: 10,
                animation: 'slide-up'
              },
              {
                id: 'neon-coral',
                name: 'Neon Coral',
                isBuiltIn: true,
                fontFamily: 'Poppins',
                fontSizePercent: 5.5,
                textColor: '#ffffff',
                highlightColor: '#ff5c35',
                stroke: true,
                strokeColor: '#000000',
                strokeWidth: 3,
                backgroundBox: false,
                animation: 'karaoke'
              },
              {
                id: 'minimal-ivory',
                name: 'Minimal Ivory',
                isBuiltIn: true,
                fontFamily: 'Montserrat',
                fontSizePercent: 4.4,
                textColor: '#f6f2ea',
                highlightColor: '#2ce59b',
                stroke: true,
                strokeColor: '#000000',
                strokeWidth: 2,
                backgroundBox: false,
                animation: 'fade'
              }
            ].map((p) => {
              const isSelected = activePresetId === p.id;
              return (
                <div key={p.id} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`obscura-choice-card ${isSelected ? 'is-selected' : ''}`}
                    style={{
                      width: '100%',
                      padding: '8px 6px',
                      fontSize: '11px',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '2px'
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                      <span
                        style={{
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          background: p.textColor || '#ffffff',
                          display: 'inline-block',
                          border: '1px solid #000'
                        }}
                      />
                      {p.name}
                    </span>
                    <span style={{ fontSize: '9px', opacity: 0.75 }}>
                      {p.animation !== 'none' ? p.animation : (p.stroke ? '+ Stroke' : 'Clean')}
                    </span>
                  </button>
                  {!p.isBuiltIn && (
                    <button
                      type="button"
                      title="Delete custom preset"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePreset(p.id, p.name);
                      }}
                      style={{
                        position: 'absolute',
                        top: '2px',
                        right: '2px',
                        background: 'transparent',
                        border: 'none',
                        color: '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '10px',
                        padding: '2px 4px'
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Font Family & Upload */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <label className="settings-field-label" style={{ margin: 0 }}>
              Font Family
            </label>
            <label
              style={{
                fontSize: '11px',
                color: 'var(--vermilion)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontWeight: 500
              }}
            >
              <span>{isUploadingFont ? 'Uploading...' : '+ Upload Font'}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".ttf,.otf,.woff,.woff2"
                onChange={handleFontUpload}
                disabled={isUploadingFont}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          <ObscuraSelect
            value={currentFontFamily}
            onChange={(val) => updateSetting('fontFamily', val)}
            previewFont={true}
            title="Select Caption Font"
            options={[
              ...(fontsData.bundled && fontsData.bundled.length > 0
                ? fontsData.bundled.map((f) => ({
                    value: f.name,
                    label: f.name,
                    badge: f.hasDevanagari ? 'Hindi' : undefined
                  }))
                : [
                    { value: 'Noto Sans Devanagari', label: 'Noto Sans Devanagari', badge: 'Hindi' },
                    { value: 'Poppins', label: 'Poppins', badge: 'Hindi' },
                    { value: 'Montserrat', label: 'Montserrat' },
                    { value: 'Inter', label: 'Inter' },
                    { value: 'Rozha One', label: 'Rozha One', badge: 'Hindi' },
                    { value: 'Hind', label: 'Hind', badge: 'Hindi' }
                  ]),
              ...(fontsData.uploaded || []).map((f) => ({
                value: f.name,
                label: f.name,
                badge: f.hasDevanagari ? 'Hindi' : 'Custom'
              }))
            ]}
          />

          {/* Devanagari Hindi support badge */}
          <div style={{ marginTop: '5px' }}>
            {isDevanagariSupported ? (
              <div
                className="font-badge-supported"
                style={{
                  padding: '4px 8px',
                  borderRadius: '4px',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  color: '#10b981',
                  fontSize: '10px'
                }}
              >
                ✓ <strong>Hindi Supported:</strong> Native Devanagari glyphs (U+0900-U+097F) available.
              </div>
            ) : (
              <div
                className="font-warning-badge"
                style={{
                  padding: '4px 8px',
                  borderRadius: '4px',
                  backgroundColor: 'rgba(234, 179, 8, 0.12)',
                  border: '1px solid rgba(234, 179, 8, 0.35)',
                  color: '#facc15',
                  fontSize: '10px',
                  lineHeight: '1.3'
                }}
              >
                ⚠️ <strong>{currentFontFamily}</strong>: Latin only. Hindi glyphs automatically fall back to <strong>Noto Sans Devanagari</strong>.
              </div>
            )}
          </div>

          {/* Licensing Reminder */}
          <div style={{ fontSize: '9.5px', color: '#64748b', marginTop: '4px', fontStyle: 'italic' }}>
            Commercial licensing notice: Verify commercial broadcast rights for any uploaded fonts used in production videos.
          </div>

          {uploadNotice && (
            <div
              style={{
                marginTop: '4px',
                fontSize: '10px',
                padding: '4px 8px',
                borderRadius: '4px',
                backgroundColor: uploadNotice.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                color: uploadNotice.type === 'success' ? '#10b981' : '#ef4444'
              }}
            >
              {uploadNotice.message}
            </div>
          )}
        </div>

        {/* Typography: Size, Alignment, Line Spacing, Uppercase */}
        <div className="obscura-section-divider" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span className="settings-field-label" style={{ margin: 0 }}>Font Scale</span>
                <span className="mono" style={{ fontSize: '11.5px', color: 'var(--ivory)' }}>{styleSettings.fontSizePercent || 4.5}%</span>
              </div>
              <input
                type="range"
                min="2.0"
                max="12.0"
                step="0.5"
                value={styleSettings.fontSizePercent || 4.5}
                onChange={(e) => updateSetting('fontSizePercent', parseFloat(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span className="settings-field-label" style={{ margin: 0 }}>Line Spacing</span>
                <span className="mono" style={{ fontSize: '11.5px', color: 'var(--ivory)' }}>{styleSettings.lineSpacing || 1.35}</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="1.8"
                step="0.05"
                value={styleSettings.lineSpacing || 1.35}
                onChange={(e) => updateSetting('lineSpacing', parseFloat(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>
          </div>

          {/* Alignment & Uppercase */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="settings-field-label" style={{ marginBottom: '6px', display: 'block' }}>Text Alignment</label>
              <div className="seg-box" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {['left', 'center', 'right'].map((align) => {
                  const isCur = (styleSettings.textAlign || 'center') === align;
                  return (
                    <button
                      key={align}
                      type="button"
                      onClick={() => updateSetting('textAlign', align)}
                      className={`seg-tab ${isCur ? 'active' : ''}`}
                      style={{ padding: '5px 2px', fontSize: '11px', textTransform: 'capitalize' }}
                    >
                      {align}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="settings-field-label" style={{ marginBottom: '6px', display: 'block' }}>Letter Casing</label>
              <button
                type="button"
                onClick={() => updateSetting('uppercase', !styleSettings.uppercase)}
                className={`tactile-btn ${styleSettings.uppercase ? 'active' : ''}`}
                style={{ width: '100%', justifyContent: 'center', height: '32px', fontSize: '11.5px' }}
              >
                {styleSettings.uppercase ? 'UPPERCASE ON' : 'Normal Casing'}
              </button>
            </div>
          </div>

          {/* Position & Vertical Offset */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="settings-field-label" style={{ marginBottom: '6px', display: 'block' }}>Screen Position</label>
              <div className="seg-box" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {['bottom', 'center', 'top'].map((pos) => {
                  const isCur = (styleSettings.position || 'bottom') === pos;
                  return (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => updateSetting('position', pos)}
                      className={`seg-tab ${isCur ? 'active' : ''}`}
                      style={{ padding: '5px 2px', fontSize: '11px', textTransform: 'capitalize' }}
                    >
                      {pos}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                <span className="settings-field-label" style={{ margin: 0 }}>Vertical Offset</span>
                <span className="mono" style={{ fontSize: '11.5px', color: 'var(--ivory)' }}>{styleSettings.verticalOffset || 0}%</span>
              </div>
              <input
                type="range"
                min="-20"
                max="20"
                step="1"
                value={styleSettings.verticalOffset || 0}
                onChange={(e) => updateSetting('verticalOffset', parseInt(e.target.value, 10))}
                style={{ width: '100%' }}
              />
            </div>
          </div>
        </div>

        {/* Colors Row (Swatches + Editable Hex + Color Pencil / Pipette) */}
        <div className="obscura-section-divider" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <ObscuraColorControl
            label="Text Color"
            value={styleSettings.textColor || '#ffffff'}
            onChange={(hex) => updateSetting('textColor', hex)}
            testId="style-text-color"
          />
          <ObscuraColorControl
            label="Active Word Color"
            value={styleSettings.highlightColor || '#38bdf8'}
            onChange={(hex) => updateSetting('highlightColor', hex)}
            testId="style-highlight-color"
          />
        </div>

        {/* Stroke Outline Section */}
        <div className="obscura-surface-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--ivory)' }}>Text Stroke Outline</span>
            <button
              type="button"
              onClick={() => {
                const nextVal = !styleSettings.stroke;
                updateSetting('stroke', nextVal);
                updateSetting('hasStroke', nextVal);
              }}
              className={`tactile-btn ${styleSettings.stroke ? 'active' : ''}`}
              style={{ height: '28px', padding: '0 10px', fontSize: '11px' }}
            >
              {styleSettings.stroke ? 'Stroke ON' : 'Stroke OFF'}
            </button>
          </div>

          {styleSettings.stroke && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--rim)' }}>
              <ObscuraColorControl
                label="Stroke Color"
                value={styleSettings.strokeColor || '#000000'}
                onChange={(hex) => updateSetting('strokeColor', hex)}
                testId="style-stroke-color"
              />
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span className="settings-field-label" style={{ margin: 0 }}>Stroke Width</span>
                  <span className="mono" style={{ fontSize: '11.5px', color: 'var(--ivory)' }}>{styleSettings.strokeWidth || 2}px</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="8"
                  step="1"
                  value={styleSettings.strokeWidth || 2}
                  onChange={(e) => updateSetting('strokeWidth', parseInt(e.target.value, 10))}
                  style={{ width: '100%' }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Background Box Section */}
        <div className="obscura-surface-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--ivory)' }}>Background Box</span>
            <button
              type="button"
              onClick={() => updateSetting('backgroundBox', !styleSettings.backgroundBox)}
              className={`tactile-btn ${styleSettings.backgroundBox ? 'active' : ''}`}
              style={{ height: '28px', padding: '0 10px', fontSize: '11px' }}
            >
              {styleSettings.backgroundBox ? 'Box ON' : 'Box OFF'}
            </button>
          </div>

          {styleSettings.backgroundBox && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--rim)' }}>
              <ObscuraColorControl
                label="Box Color"
                value={styleSettings.backgroundColor || '#000000'}
                onChange={(hex) => updateSetting('backgroundColor', hex)}
                testId="style-box-color"
              />

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span className="settings-field-label" style={{ margin: 0 }}>Box Opacity</span>
                  <span className="mono" style={{ fontSize: '11.5px', color: 'var(--ivory)' }}>
                    {Math.round((styleSettings.backgroundOpacity !== undefined ? styleSettings.backgroundOpacity : 0.7) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={styleSettings.backgroundOpacity !== undefined ? styleSettings.backgroundOpacity : 0.7}
                  onChange={(e) => updateSetting('backgroundOpacity', parseFloat(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span className="settings-field-label" style={{ margin: 0 }}>Padding</span>
                    <span className="mono" style={{ fontSize: '11.5px', color: 'var(--ivory)' }}>
                      {styleSettings.backgroundPadding !== undefined ? styleSettings.backgroundPadding : 12}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="4"
                    max="32"
                    step="2"
                    value={styleSettings.backgroundPadding !== undefined ? styleSettings.backgroundPadding : 12}
                    onChange={(e) => updateSetting('backgroundPadding', parseInt(e.target.value, 10))}
                    style={{ width: '100%' }}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span className="settings-field-label" style={{ margin: 0 }}>Radius</span>
                    <span className="mono" style={{ fontSize: '11.5px', color: 'var(--ivory)' }}>
                      {styleSettings.borderRadius !== undefined ? styleSettings.borderRadius : 8}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="24"
                    step="2"
                    value={styleSettings.borderRadius !== undefined ? styleSettings.borderRadius : 8}
                    onChange={(e) => updateSetting('borderRadius', parseInt(e.target.value, 10))}
                    style={{ width: '100%' }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Animations & Motion Quick Switch */}
        <div className="obscura-surface-card">
          <label className="settings-field-label" style={{ marginBottom: '10px', display: 'block' }}>
            Remotion Motion & Animation
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '10px' }}>
            {[
              { id: 'none', label: 'Static' },
              { id: 'fade', label: 'Fade' },
              { id: 'pop', label: 'Pop Spring' },
              { id: 'slide-up', label: 'Slide Up' },
              { id: 'karaoke', label: 'Karaoke' },
              { id: 'typewriter', label: 'Typewriter' }
            ].map((anim) => {
              const isCur = (styleSettings.animation || 'none') === anim.id;
              return (
                <button
                  key={anim.id}
                  type="button"
                  onClick={() => updateSetting('animation', anim.id)}
                  className={`tactile-btn ${isCur ? 'active' : ''}`}
                  style={{ justifyContent: 'center', height: '30px', padding: '0 6px', fontSize: '11px' }}
                >
                  {anim.label}
                </button>
              );
            })}
          </div>

          {styleSettings.animation && styleSettings.animation !== 'none' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--rim)' }}>
              <span style={{ fontSize: '11px', color: 'var(--ink-2)' }}>Speed</span>
              <div className="seg-box" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {['slow', 'normal', 'fast'].map((spd) => {
                  const isCur = (styleSettings.animationSpeed || 'normal') === spd;
                  return (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => updateSetting('animationSpeed', spd)}
                      className={`seg-tab ${isCur ? 'active' : ''}`}
                      style={{ padding: '3px 10px', fontSize: '11px', textTransform: 'capitalize' }}
                    >
                      {spd}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
    </div>
  );
}
