(() => {
  'use strict';
  const toggle = document.getElementById('hand-toggle');
  const label = toggle.querySelector('span');
  const help = document.getElementById('hand-help');
  const note = document.getElementById('hand-note');
  const cursor = document.getElementById('hand-pointer');
  const idleLimit = 30000;
  let session, fade, target;
  toggle.hidden = false;

  function notify(title, message, ms = 3200) {
    clearTimeout(fade);
    const heading = document.createElement('strong');
    heading.textContent = title;
    note.replaceChildren(heading, message);
    note.className = '';
    void note.offsetWidth;
    note.className = 'shown';
    if (ms) fade = setTimeout(() => { note.className = 'leaving'; }, ms);
  }
  function aim(next) {
    if (target === next) return;
    target?.classList.remove('hand-aim');
    target = next;
    target?.classList.add('hand-aim');
  }
  function status(text, title) {
    label.textContent = text;
    toggle.title = title;
    toggle.setAttribute('aria-label', title);
    toggle.setAttribute('aria-pressed', String(!!session));
  }
  function stop(title = 'Manual control', detail = 'Camera off. Use your mouse or touch screen.') {
    if (!session) return;
    const s = session;
    session = null;
    clearTimeout(s.timeout);
    clearInterval(s.clock);
    cancelAnimationFrame(s.raf);
    s.worker?.terminate();
    s.video.srcObject?.getTracks().forEach(t => t.stop());
    s.video.srcObject = null;
    delete cursor.dataset.scroll;
    cursor.hidden = true;
    cursor.classList.remove('pinch');
    aim(null);
    status('Hand mouse', 'Hand mouse');
    notify(title, detail);
  }
  function activity(s) {
    s.end = performance.now() + idleLimit;
  }
  function idleStop() {
    stop('Manual control', 'No hand activity for 30 seconds. Camera off.');
  }
  function activate(s) {
    clearTimeout(s.timeout);
    activity(s);
    s.scrollY = window.scrollY;
    function tick() {
      const remaining = Math.max(0, s.end - performance.now());
      if (!remaining) return idleStop();
      cursor.style.setProperty('--left', remaining / idleLimit * 100 + '%');
      const seconds = remaining > 10000 ? 'Stop' : Math.ceil(remaining / 1000) + 's';
      if (s.seconds !== seconds) {
        s.seconds = seconds;
        status(seconds, 'Stop hand mouse');
      }
    }
    tick();
    s.clock = setInterval(tick, 200);
    notify('Hand mouse on', 'Point to move. Pinch to click. Hold near the top or bottom to scroll.');
  }
  // Animate between camera frames, but never keep scrolling on stale input.
  function scrollFrame(s, now) {
    const dt = Math.min(40, now - (s.lastFrame || now));
    s.lastFrame = now;
    if (!s.edge || now - s.seen > 180 || now - s.since < 300 || now >= s.end) {
      if (cursor.hasAttribute('data-scroll')) delete cursor.dataset.scroll;
      return;
    }
    const before = window.scrollY;
    const speed = .18 + .56 * s.depth;
    window.scrollBy({top: s.edge * speed * dt, behavior:'instant'});
    s.scrollY = window.scrollY;
    if (s.scrollY === before) { delete cursor.dataset.scroll; return; }
    activity(s);
    const cue = s.edge < 0 ? '↑ Scroll up' : '↓ Scroll down';
    if (cursor.dataset.scroll !== cue) cursor.dataset.scroll = cue;
    cursor.style.setProperty('--cue-x', 17 + Math.max(80 - s.x, Math.min(0, innerWidth - 80 - s.x)) + 'px');
  }
  const clamp = x => Math.max(0, Math.min(1, x));
  function track(s, points) {
    const now = performance.now();
    if (s.end && now >= s.end) return idleStop();
    if (!points) {
      s.edge = 0;
      s.palm = 0;
      if (now - s.seen > 240) {
        cursor.hidden = true;
        aim(null);
        s.x = null;
        s.anchor = null;
        s.armed = false;
        s.pinch = false;
        cursor.classList.remove('pinch');
      }
      return;
    }
    s.seen = now;
    const ratio = s.video.videoWidth / s.video.videoHeight;
    const dist = (a,b) => Math.hypot((points[a].x - points[b].x) * ratio, points[a].y - points[b].y);
    const size = Math.max(.001, dist(0,9), dist(5,17));
    const gap = dist(4,8) / size;
    if (!s.end) {
      // Four straight fingers and a separated thumb, independent of handedness.
      const open = size > .075 && gap > .48 && dist(4,9) > .52 * size &&
        [8,12,16,20].every(i => dist(i,0) > 1.12 * dist(i-2,0) &&
          dist(i,i-3) > .83 * (dist(i,i-2) + dist(i-2,i-3)));
      if (!open) { s.palm = 0; return; }
      if (!s.palm) s.palm = now;
      if (now - s.palm < 460) return;
      activate(s);
    }
    const tip = points[8];
    const x = clamp((.85 - tip.x) / .70) * (innerWidth - 1);
    const y = clamp((tip.y - .12) / .69) * (innerHeight - 1);
    // Lock aim as the fingers come together, so the pinch itself cannot drag a link away.
    if (s.x == null) { s.x = x; s.y = y; }
    if (gap > .36) {
      const move = Math.hypot(x - s.x, y - s.y);
      const blend = move < 3 ? 0 : Math.min(.78, .24 + move / 230);
      s.x += (x - s.x) * blend;
      s.y += (y - s.y) * blend;
    }
    // Measure displacement from the last deliberate move, ignoring small camera jitter.
    if (!s.anchor || Math.hypot(s.x - s.anchor.x, s.y - s.anchor.y) > Math.max(12, innerWidth * .012)) {
      if (s.anchor) activity(s);
      s.anchor = {x:s.x, y:s.y};
    }
    cursor.hidden = false;
    cursor.style.transform = 'translate3d(' + s.x + 'px,' + s.y + 'px,0)';
    const hit = document.elementFromPoint(s.x, s.y)?.closest('a[href],button:not(:disabled),input[type=range]:not(:disabled),select');
    aim(hit);
    if (gap > .42) {
      s.armed = true;
      s.pinch = false;
      cursor.classList.remove('pinch');
    }
    if (gap < .23 && s.armed && !s.pinch) {
      s.armed = false;
      s.edge = 0;
      activity(s);
      s.pinch = true;
      cursor.classList.add('pinch');
      if (hit && now - s.lastClick > 550) {
        s.lastClick = now;
        if (hit.matches('input[type=range]')) {
          const rect = hit.getBoundingClientRect();
          hit.value = +hit.min + clamp((s.x - rect.left) / rect.width) * (hit.max - hit.min);
          hit.dispatchEvent(new Event('input', {bubbles:true}));
        } else if (hit.matches('select')) {
          hit.selectedIndex = (hit.selectedIndex + 1) % hit.options.length;
          hit.dispatchEvent(new Event('change', {bubbles:true}));
        } else hit.click();
        s.scrollY = window.scrollY;
        return;
      }
    }
    // Let content pass under the pointer without interrupting the scroll.
    const band = Math.min(120, Math.max(54, innerHeight * .12));
    const edge = gap < .36 || hit?.closest('.site-head') ? 0 :
      s.y < band ? -1 : s.y > innerHeight - band ? 1 : 0;
    s.depth = clamp(1 - Math.min(s.y, innerHeight - s.y) / band);
    if (s.edge !== edge) { s.edge = edge; s.since = now; }
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.Worker || !window.createImageBitmap) {
      notify('Hand mouse unavailable', 'Try a recent browser with camera access on HTTPS.', 5500);
      return;
    }
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    const s = session = {video, seen:0, lastClick:-1000};
    status('Stop', 'Cancel hand mouse');
    notify('Camera permission', 'Allow the camera to start hand tracking.', 0);
    const fail = () => {
      if (session === s) stop('Tracking unavailable', 'Camera off. Check your connection and browser, then try again.');
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:24}},audio:false
      });
      if (session !== s) { stream.getTracks().forEach(t => t.stop()); return; }
      video.srcObject = stream;
      stream.getVideoTracks()[0].onended = () => { if (session === s) stop(); };
      s.timeout = setTimeout(fail, 60000);
      notify('Loading hand tracking…', 'Get ready to show an open palm.', 0);
      await video.play();
      if (session !== s) return;
      const worker = s.worker = new Worker('./hand-worker.js');
      let pending = false, last = -100, frameTime = -1;
      function capture(now) {
        if (session !== s) return;
        s.raf = requestAnimationFrame(capture);
        if (s.end) scrollFrame(s, now);
        if (pending || now - last < 45 || video.readyState < 2 || frameTime === video.currentTime) return;
        pending = true;
        frameTime = video.currentTime;
        last = now;
        createImageBitmap(video).then(frame => {
          if (session !== s) { frame.close(); return; }
          worker.postMessage({frame,time:now},[frame]);
        }).catch(fail);
      }
      worker.onerror = fail;
      worker.onmessage = ({data}) => {
        if (session !== s) return;
        if (data.error) return fail();
        if (data.ready) {
          clearTimeout(s.timeout);
          s.timeout = setTimeout(() => stop('No palm detected', 'Camera off. Select Hand mouse to try again.'), 30000);
          notify('Show an open palm', 'Keep your whole hand in view for half a second.', 0);
          s.raf = requestAnimationFrame(capture);
        } else {
          pending = false;
          track(s, data.points);
        }
      };
    } catch (error) {
      if (session !== s) return;
      if (error.name === 'NotAllowedError') stop('Camera permission needed', 'Manual control is on. Allow camera access in site settings to try again.');
      else stop('Camera unavailable', 'Manual control is on. Check your camera and try again.');
    }
  }
  toggle.onclick = () => {
    if (session) { stop(); return; }
    help.returnValue = '';
    help.showModal();
  };
  help.onclose = () => { if (help.returnValue === 'start' && !document.hidden) start(); };
  function manual(e) {
    if (!session || !e.isTrusted) return;
    if (e.type === 'pointermove' && (!session.end || !(e.movementX || e.movementY))) return;
    if (e.target.closest?.('#hand-toggle') && e.type === 'pointerdown') return;
    stop();
  }
  // Stop on a physical gesture, but keep its normal browser action intact.
  for (const type of ['pointermove','pointerdown','wheel','touchmove','keydown']) {
    window.addEventListener(type,manual,{capture:true,passive:true});
  }
  // Catch scrollbar drags and other native page scrolling without stopping our own frames.
  window.addEventListener('scroll', () => {
    if (session?.end && window.scrollY !== session.scrollY) stop();
  }, {passive:true});
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', () => stop());
})();
