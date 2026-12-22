import React from 'react';

export default function StepIndicator({ currentStep }) {
  const steps = [
    { number: 1, title: '1. Upload Video', description: 'Select MP4, MOV, MKV or WebM' },
    { number: 2, title: '2. Generate Subtitles', description: 'GPU faster-whisper decoding' },
    { number: 3, title: '3. Review & Export', description: 'Inspect words & download SRT' }
  ];

  return (
    <div className="step-indicator-bar">
      {steps.map((step) => {
        const isActive = currentStep === step.number;
        const isCompleted = currentStep > step.number;

        let statusClass = '';
        if (isActive) statusClass = 'active';
        else if (isCompleted) statusClass = 'completed';

        return (
          <div key={step.number} className={`step-card ${statusClass}`}>
            <div className="step-badge">
              {isCompleted ? '✓' : step.number}
            </div>
            <div className="step-info">
              <div className="step-name">{step.title}</div>
              <div className="step-desc">{step.description}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
