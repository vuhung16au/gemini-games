import React from 'react';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="dino-modal-backdrop" role="dialog" aria-modal="true" aria-label="How to Play Dino Run">
      <div className="dino-modal-card">
        <div className="dino-modal-head">
          <h2>How to Play Dino Run (404 Runner)</h2>
          <button type="button" className="dino-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="dino-modal-body">
          <section>
            <h3>Objective</h3>
            <p>
              Inspired by Chrome&apos;s offline 404 dinosaur and the HSC QuestionBanks 404 Proof
              Runner! Leap over ground hazards and duck under flying obstacles as speed climbs.
            </p>
          </section>

          <section>
            <h3>Controls</h3>
            <ul>
              <li>
                <strong>Jump / Double Jump:</strong> <code>Space</code>, <code>Up Arrow</code>,{' '}
                <code>W</code>, or tap the canvas / <strong>Jump</strong> button. Press again
                mid-air to <strong>Double Jump</strong> over tall math towers!
              </li>
              <li>
                <strong>Duck / Fast-Fall:</strong> Hold <code>Down Arrow</code>, <code>S</code>, or
                the <strong>Duck</strong> button
              </li>
              <li>
                <strong>Fullscreen:</strong> Press <code>F</code> or click{' '}
                <strong>Fullscreen</strong>
              </li>
              <li>
                <strong>Pause:</strong> <code>P</code> or <code>Escape</code>
              </li>
            </ul>
          </section>

          <section>
            <h3>Two Built-In Modes &amp; Hex High Score</h3>
            <ul>
              <li>
                <strong>Classic Desert (Default):</strong> Pixel cacti, flapping pterodactyls, and
                Day/Night cycles every 700 points.
              </li>
              <li>
                <strong>404 Math Proof Runner:</strong> Graduation-cap T-Rex dodging{' '}
                <code>∑</code>, <code>∫</code>, <code>[A]</code>, flying <code>−</code> /{' '}
                <code>÷0</code> / <code>sin(x)</code>, and tall double-jump towers (<code>∬</code>,{' '}
                <code>πⁿ</code>, <code>|x|</code>, <code>a²+b²=c²</code>)!
              </li>
              <li>
                <strong>Hex HI Score:</strong> Your best score (<code>HI</code>) is displayed in
                hexadecimal (e.g. <code>0x0035E</code>).
              </li>
            </ul>
          </section>
        </div>

        <div className="dino-modal-foot">
          <button type="button" className="dino-primary-btn" onClick={onClose}>
            Back to Run
          </button>
        </div>
      </div>
    </div>
  );
};
