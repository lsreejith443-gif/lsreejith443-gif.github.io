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

  const tipNote = toggle.querySelector('.hand-tip');
  const tipTimer = setTimeout(() => {
    if (document.hidden || window.scrollY > 80 || help.open || session) return;
    try {
      if (sessionStorage.getItem('hand-tip-seen')) return;
      sessionStorage.setItem('hand-tip-seen', 'yes');
    } catch { /* Storage may be disabled. */ }
    tipNote.hidden = false;
    setTimeout(hideTip, 5400);
  }, 1100);
  function hideTip() {
    clearTimeout(tipTimer);
    tipNote.hidden = true;
  }
  window.addEventListener('scroll', hideTip, {once:true, passive:true});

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
    notify('Hand mouse on', 'Point to move. Pinch to click. Show a V sign to scroll.');
  }
  // The V sign sets a neutral position wherever the hand is comfortable.
  // Small vertical offsets control speed, without needing to reach a screen edge.
  function scrollGesture(s, points, dist, gap, now) {
    const straight = i => dist(i,0) > 1.10 * dist(i-2,0) &&
      dist(i,i-3) > .82 * (dist(i,i-2) + dist(i-2,i-3));
    const two = gap > .32 && straight(8) && straight(12) && !straight(16) && !straight(20);
    if (!two) {
      s.speed = 0;
      if (s.scroll && now - s.scroll.last < 140) return true;
      s.scroll = null;
      delete cursor.dataset.scroll;
      return false;
    }
    const height = (points[5].y + points[9].y + points[6].y + points[10].y) / 4;
    const mode = s.scroll ||= {origin:height, start:now, offset:0};
    mode.last = now;
    aim(null);
    s.armed = false;
    s.pinch = false;
    cursor.classList.remove('pinch');
    if (now - mode.start < 160) {
      mode.origin = height;
      return true;
    }
    if (!mode.ready) {
      mode.ready = true;
      activity(s);
    }
    mode.offset += .48 * (height - mode.origin - mode.offset);
    const amount = clamp((Math.abs(mode.offset) - .025) / .085);
    s.speed = Math.sign(mode.offset) * amount * .85;
    setDestination(s, innerWidth/2, innerHeight/2 + Math.sign(s.speed) * amount * innerHeight * .12);
    const cue = !s.speed ? '↕ Move hand up or down' : s.speed < 0 ? '↑ Scroll up' : '↓ Scroll down';
    if (cursor.dataset.scroll !== cue) cursor.dataset.scroll = cue;
    return true;
  }
  function scrollFrame(s, now) {
    const dt = Math.min(40, now - (s.lastFrame || now));
    s.lastFrame = now;
    if (!s.speed || now - s.seen > 200 || now >= s.end) return;
    const before = window.scrollY;
    window.scrollBy({top:s.speed * dt, behavior:'instant'});
    if (window.scrollY !== before) activity(s);
  }
  const clamp = x => Math.max(0, Math.min(1, x));
  function hitAt(s) {
    return document.elementFromPoint(s.x, s.y)?.closest('a[href],button:not(:disabled),input[type=range]:not(:disabled),select');
  }
  function setDestination(s, x, y) {
    if (s.x == null) {
      s.x = s.toX = x;
      s.y = s.toY = y;
      s.vx = s.vy = 0;
      return;
    }
    // Ignore small landmark tremors, but follow deliberate sweeps closely.
    const d = Math.hypot(x - s.toX, y - s.toY);
    const quiet = Math.min(6, Math.max(3, innerWidth * .0035));
    if (d < quiet) return;
    const weight = Math.min(1, .22 + (d - quiet) / 45);
    s.toX += (x - s.toX) * weight;
    s.toY += (y - s.toY) * weight;
  }
  // Integrate a critically damped spring on display frames, independent of inference rate.
  function drawPointer(s, now) {
    if (s.x == null) return;
    const dt = Math.max(0, Math.min(.05, (now - (s.drawTime || now)) / 1000));
    s.drawTime = now;
    const rate = 37;
    const decay = Math.exp(-rate * dt);
    const dx = s.x - s.toX, dy = s.y - s.toY;
    const ax = s.vx + rate * dx, ay = s.vy + rate * dy;
    s.x = s.toX + (dx + ax * dt) * decay;
    s.y = s.toY + (dy + ay * dt) * decay;
    s.vx = (s.vx - rate * ax * dt) * decay;
    s.vy = (s.vy - rate * ay * dt) * decay;
    cursor.style.transform = 'translate3d(' + s.x.toFixed(2) + 'px,' + s.y.toFixed(2) + 'px,0)';
    cursor.hidden = false;
    if (!s.scroll) aim(hitAt(s));
  }
  function track(s, points) {
    const now = performance.now();
    if (s.end && now >= s.end) return idleStop();
    if (!points) {
      s.speed = 0;
      s.palm = 0;
      if (now - s.seen > 240) {
        s.scroll = null;
        delete cursor.dataset.scroll;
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
    if (scrollGesture(s, points, dist, gap, now)) return;
    const tip = points[8];
    const x = clamp((.85 - tip.x) / .70) * (innerWidth - 1);
    const y = clamp((tip.y - .12) / .69) * (innerHeight - 1);
    // Lock aim as the fingers come together, so the pinch itself cannot drag a link away.
    if (s.x == null || (gap > .36 && !s.pinch)) setDestination(s, x, y);
    else {
      s.toX = s.x;
      s.toY = s.y;
      s.vx = s.vy = 0;
    }
    // Measure displacement from the last deliberate move, ignoring small camera jitter.
    if (!s.anchor || Math.hypot(s.x - s.anchor.x, s.y - s.anchor.y) > Math.max(12, innerWidth * .012)) {
      if (s.anchor) activity(s);
      s.anchor = {x:s.x, y:s.y};
    }
    if (gap > .42) {
      s.armed = true;
      s.pinch = false;
      cursor.classList.remove('pinch');
    }
    if (gap < .23 && s.armed && !s.pinch) {
      s.armed = false;
      activity(s);
      s.pinch = true;
      cursor.classList.add('pinch');
      const hit = hitAt(s);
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
        return;
      }
    }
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
        if (s.end) {
          scrollFrame(s, now);
          drawPointer(s, now);
        }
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
    hideTip();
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
  // A page scroll event alone cannot distinguish a gesture from a manual scroll.
  // Physical wheel, touch, pointer and key events above are the takeover signals.
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', () => stop());
})();
