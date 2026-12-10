import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export default function App() {
  const [submissionState, setSubmissionState] = useState('');
  const [activeDetail, setActiveDetail] = useState(null);
  const [isClosingDetail, setIsClosingDetail] = useState(false);
  const fireflyLayerRef = useRef(null);
  const [fireflies] = useState(() => Array.from({ length: 40 }, (_, index) => {
    const columns = 8;
    const rows = 5;
    const column = index % columns;
    const row = Math.floor(index / columns);
    return {
      id: index,
      left: `${((column + 0.15 + Math.random() * 0.7) / columns) * 100}%`,
      top: `${((row + 0.15 + Math.random() * 0.7) / rows) * 100}%`,
      duration: `${7 + Math.random() * 11}s`,
      delay: `${Math.random() * -16}s`,
      driftX: `${Math.round(Math.random() * 90 - 45)}px`,
      driftY: `${Math.round(Math.random() * 90 - 45)}px`,
      size: `${2 + Math.random() * 3}px`,
    };
  }), []);
  const detailButtonsRef = useRef(new Map());
  const widthResetTimersRef = useRef(new Map());
  const previousButtonRectsRef = useRef(null);
  const animationFrameRef = useRef(null);
  const detailSections = [
    { id: 'aesthetic', title: 'Dress code' },
    { id: 'venue', title: 'Venue' },
    { id: 'timings', title: 'Timings' },
    { id: 'accommodation', title: 'Accommodation' },
    { id: 'gifts', title: 'Gifts' },
  ];

  useEffect(() => {
    function moveFirefliesAway(event) {
      const fireflies = fireflyLayerRef.current?.children;
      if (!fireflies) return;

      for (const firefly of fireflies) {
        const rect = firefly.getBoundingClientRect();
        const deltaX = rect.left + rect.width / 2 - event.clientX;
        const deltaY = rect.top + rect.height / 2 - event.clientY;
        const distance = Math.hypot(deltaX, deltaY);
        const radius = 140;

        if (distance < radius && distance > 0) {
          const push = (radius - distance) * 0.65;
          firefly.style.setProperty('--repel-x', `${(deltaX / distance) * push}px`);
          firefly.style.setProperty('--repel-y', `${(deltaY / distance) * push}px`);
        } else {
          firefly.style.setProperty('--repel-x', '0px');
          firefly.style.setProperty('--repel-y', '0px');
        }
      }
    }

    window.addEventListener('pointermove', moveFirefliesAway);
    return () => window.removeEventListener('pointermove', moveFirefliesAway);
  }, []);

  function rememberDetailButtonPositions() {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      previousButtonRectsRef.current = new Map(
        [...detailButtonsRef.current].map(([id, button]) => [id, button.getBoundingClientRect()]),
      );
    }
  }

  function toggleDetail(detailId) {
    if (activeDetail === detailId) {
      if (isClosingDetail) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        rememberDetailButtonPositions();
        setActiveDetail(null);
      } else {
        const panel = document.getElementById('detail-info');
        if (panel) {
          const rect = panel.getBoundingClientRect();
          Object.assign(panel.style, {
            position: 'fixed',
            left: `${rect.left + window.scrollX}px`,
            top: `${rect.top + window.scrollY}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            margin: '0',
            zIndex: '2',
            pointerEvents: 'none',
          });
        }
        rememberDetailButtonPositions();
        setIsClosingDetail(true);
      }
      return;
    }

    rememberDetailButtonPositions();
    setIsClosingDetail(false);
    setActiveDetail((current) => current === detailId ? null : detailId);
  }

  function finishDetailClose(event) {
    if (event.target !== event.currentTarget || event.animationName !== 'dismiss-detail' || !isClosingDetail) return;
    setActiveDetail(null);
    setIsClosingDetail(false);
  }

  function dodgeDecline(event) {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const marginX = window.innerWidth * 0.1;
    const marginY = window.innerHeight * 0.1;
    const maxLeft = Math.max(marginX, window.innerWidth - marginX - rect.width);
    const maxTop = Math.max(marginY, window.innerHeight - marginY - rect.height);
    const left = marginX + Math.random() * (maxLeft - marginX);
    const top = marginY + Math.random() * (maxTop - marginY);

    button.style.transition = 'none';
    button.style.position = 'fixed';
    button.style.left = `${rect.left + scrollX}px`;
    button.style.top = `${rect.top + scrollY}px`;
    button.style.zIndex = '20';
    button.style.margin = '0';
    void button.offsetWidth;

    requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      button.style.transition = reduceMotion ? 'none' : 'left 650ms ease, top 650ms ease';
      button.style.left = `${left + scrollX}px`;
      button.style.top = `${top + scrollY}px`;
    });
  }

  useLayoutEffect(() => {
    const previousRects = previousButtonRectsRef.current;
    previousButtonRectsRef.current = null;
    if (!previousRects) return undefined;

    const movingButtons = [];
    for (const [id, button] of detailButtonsRef.current) {
      const previousRect = previousRects.get(id);
      if (!previousRect) continue;
      const nextRect = button.getBoundingClientRect();
      const offsetX = previousRect.left - nextRect.left;
      const offsetY = previousRect.top - nextRect.top;
      const widthChanges = Math.abs(previousRect.width - nextRect.width) > 0.5;
      if (offsetX === 0 && offsetY === 0 && !widthChanges) continue;
      const oldWidthTimer = widthResetTimersRef.current.get(button);
      if (oldWidthTimer) {
        clearTimeout(oldWidthTimer);
        widthResetTimersRef.current.delete(button);
        button.style.width = '';
      }
      button.style.transition = 'none';
      button.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
      if (widthChanges) button.style.width = `${previousRect.width}px`;
      movingButtons.push({ button, targetWidth: nextRect.width, widthChanges });
    }

    if (!movingButtons.length) return undefined;
    void movingButtons[0].button.offsetWidth;
    animationFrameRef.current = requestAnimationFrame(() => {
      movingButtons.forEach(({ button, targetWidth, widthChanges }) => {
        button.style.transition = '';
        button.style.transform = '';
        if (widthChanges) {
          button.style.width = `${targetWidth}px`;
          const widthResetTimer = setTimeout(() => {
            button.style.width = '';
            widthResetTimersRef.current.delete(button);
          }, 720);
          widthResetTimersRef.current.set(button, widthResetTimer);
        }
      });
      animationFrameRef.current = null;
    });

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [activeDetail, isClosingDetail]);

  async function submitRsvp(event) {
    event.preventDefault();
    setSubmissionState('Sending your RSVP…');

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const submission = Object.fromEntries(form.entries());
    submission.attending = event.nativeEvent.submitter?.value;
    let response;
    try {
      response = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submission),
      });
    } catch {
      setSubmissionState('We couldn’t save your RSVP. Please try again.');
      return;
    }

    if (!response.ok) {
      setSubmissionState('We couldn’t save your RSVP. Please try again.');
      return;
    }

    formElement.reset();
    formElement.querySelector('[name="attending"][value="No"]')?.removeAttribute('style');
    setSubmissionState('Thank you — your RSVP has been received.');
  }

  return (
    <main>
      <div className="sparkle-layer" aria-hidden="true" ref={fireflyLayerRef}>
        {fireflies.map((firefly) => (
          <span
            className="firefly"
            key={firefly.id}
            style={{
              left: firefly.left,
              top: firefly.top,
              '--flight-duration': firefly.duration,
              '--flight-delay': firefly.delay,
              '--drift-x': firefly.driftX,
              '--drift-y': firefly.driftY,
              '--firefly-size': firefly.size,
            }}
          />
        ))}
      </div>
      <section className="slide hero-slide" aria-label="Welcome">
        <img className="hero-corner-flower hero-corner-flower-bottom" src="/Assets/hero%20page%20corner%20flower.png" alt="" aria-hidden="true" />
        <img className="hero-corner-flower hero-corner-flower-top" src="/Assets/hero%20page%20corner%20flower.png" alt="" aria-hidden="true" />
        <p className="eyebrow">We’re getting married</p>
        <h1>Carissa & Daniel</h1>
        <p className="date">23 - 11 - 2028 · Somewhere</p>
        <a className="scroll-prompt" href="#rsvp" aria-label="Scroll to RSVP">
          <span aria-hidden="true">↓</span>
        </a>
      </section>

      <section className="slide rsvp-slide" id="rsvp" aria-labelledby="rsvp-title">
        <img className="rsvp-corner-flower rsvp-corner-flower-top" src="/Assets/Top%20right%20flower%202.png" alt="" aria-hidden="true" />
        <img className="rsvp-corner-flower rsvp-corner-flower-bottom" src="/Assets/Top%20right%20flower%202.png" alt="" aria-hidden="true" />
        <p className="eyebrow">We hope you can join us</p>
        <h2 id="rsvp-title">RSVP</h2>
        <form className="rsvp-form" onSubmit={submitRsvp}>
          <label>
            Your name
            <input name="name" autoComplete="name" required />
          </label>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Number of guests
            <input name="guests" type="number" min="1" max="10" defaultValue="1" required />
          </label>
          <label>
            Dietary requirements
            <textarea name="dietary_requirements" rows="2" />
          </label>
          <div className="form-actions form-wide">
            <button type="submit" name="attending" value="Yes">Accept</button>
            <span className="decline-slot">
              <button type="submit" name="attending" value="No" onMouseEnter={dodgeDecline}>Decline</button>
            </span>
          </div>
          <p className="form-status form-wide" role="status" aria-live="polite">{submissionState}</p>
        </form>
        <a className="scroll-prompt" href="#details" aria-label="Scroll to wedding details">
          <span aria-hidden="true">↓</span>
        </a>
      </section>

      <section className="slide details-slide" id="details" aria-labelledby="details-title">
        <p className="eyebrow">Everything you need to know</p>
        <h2 id="details-title">Wedding details</h2>
        <div className={`details-layout${activeDetail && !isClosingDetail ? ' has-selection' : ''}`}>
          <div className="details-list">
            {detailSections.map((detail) => (
              <button
                className="detail-button"
                key={detail.id}
                type="button"
                ref={(button) => {
                  if (button) detailButtonsRef.current.set(detail.id, button);
                  else detailButtonsRef.current.delete(detail.id);
                }}
                aria-expanded={activeDetail === detail.id}
                aria-controls={activeDetail === detail.id ? 'detail-info' : undefined}
                onClick={() => toggleDetail(detail.id)}
              >
                <span>{detail.title}</span>
              </button>
            ))}
          </div>
          {activeDetail && (
            <article
              className={`detail-info${isClosingDetail ? ' is-closing' : ''}`}
              id="detail-info"
              key={activeDetail}
              aria-live="polite"
              onAnimationEnd={finishDetailClose}
            >
              <p className="eyebrow">Wedding details</p>
              <h3>{detailSections.find((detail) => detail.id === activeDetail)?.title}</h3>
              <p>Details will be added here.</p>
            </article>
          )}
        </div>
      </section>
    </main>
  );
}
