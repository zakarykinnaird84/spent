// Garden Sweeper page: as you scroll, the butterfly softly blurs and fades away over the title.
// Transforms only, one frame at a time; nothing moves for people who ask for reduced motion.

// The story: the phone and the words stay pinned while you scroll through a tall section.
// How far you are through it picks the step (the words and dots change in place), and also scrubs
// the one story video: scrolling fast-forwards it through that step's part of the recording.
// Stop scrolling and it plays on from there; at the end of a step's part the page glides on to the next step.
// While you scroll the video along, a fast-forward badge shows on the screen (rewind when scrolling back),
// and the bars under the phone fill with each step's progress.
// The last step shows a still (the album). With reduced motion nothing scrubs, plays or moves by itself.
(function () {
    const scrolly = document.querySelector(".gs-scrolly");

    if (!scrolly) {
        return;
    }

    const copies = Array.from(scrolly.querySelectorAll(".gs-copy"));
    const screens = Array.from(scrolly.querySelectorAll(".gs-screen"));
    const dots = Array.from(scrolly.querySelectorAll(".gs-dot"));
    const video = scrolly.querySelector(".gs-story-video");
    const segments = video ? video.dataset.segments.split(" ").map(Number) : [];
    const count = dots.length;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let current = 0;
    let inView = false;
    let queued = false;
    let scrolling = false;
    let idleTimer = 0;
    let target = 0;
    let shown = 0;
    let easing = false;
    let advanceTimer = 0;
    let autoScrolling = false;
    const fills = dots.map((dot) => dot.querySelector(".gs-dot__fill"));

    const forStep = (el, index) => el.dataset.steps
        ? el.dataset.steps.split(" ").map(Number).includes(index)
        : Number(el.dataset.step) === index;

    function segmentEnd() {
        return segments[current + 1] - 0.05;
    }

    function show(index) {
        if (index === current) {
            return;
        }

        const previous = current;
        current = index;
        [copies, screens, dots].forEach((list) => list.forEach((el) => {
            el.classList.toggle("is-on", forStep(el, index));
        }));
        // The one leaving sits just under the new one while it fades in.
        [copies, screens].forEach((list) => list.forEach((el) => {
            el.classList.toggle("was-on", forStep(el, previous) && !forStep(el, index));
        }));
    }

    // Glide the video toward where the scroll says it should be, so scrubbing looks smooth.
    function glide() {
        if (!video) {
            easing = false;
            return;
        }

        if (video.readyState < 1) {
            // Not loaded yet: try again next frame.
            window.requestAnimationFrame(glide);
            return;
        }

        const gap = target - shown;
        shown = Math.abs(gap) < 0.02 ? target : shown + gap * 0.22;

        if (Math.abs(video.currentTime - shown) > 0.02) {
            video.currentTime = shown;
        }

        if (shown !== target) {
            window.requestAnimationFrame(glide);
        } else {
            easing = false;
        }
    }

    // The scroll position where a step begins.
    function stepTop(index) {
        const vh = document.documentElement.clientHeight || window.innerHeight;
        const top = scrolly.getBoundingClientRect().top + window.scrollY;
        const travel = Math.max(1, scrolly.offsetHeight - vh);
        return top + travel * (index / count) + 2;
    }

    // At the end of a step's part, glide on to the next step (only if nobody is scrolling).
    function advance() {
        window.clearTimeout(advanceTimer);
        advanceTimer = window.setTimeout(() => {
            if (scrolling || !inView || current >= count - 1) {
                return;
            }

            autoScrolling = true;
            window.scrollTo({ top: stepTop(current + 1), behavior: "smooth" });
        }, 700);
    }

    // Fill the bar for each step: done ones full, the current one by how far its part has played.
    function paintBars() {
        const time = video ? video.currentTime : 0;
        fills.forEach((fill, i) => {
            let amount = i < current ? 1 : 0;

            if (i === current) {
                amount = i < segments.length - 1
                    ? Math.min(Math.max((time - segments[i]) / (segments[i + 1] - 0.05 - segments[i]), 0), 1)
                    : 1;
            }

            fill.style.transform = `scaleX(${amount.toFixed(3)})`;
        });

        if (inView) {
            window.requestAnimationFrame(paintBars);
        } else {
            painting = false;
        }
    }

    let painting = false;

    function startPainting() {
        if (!painting) {
            painting = true;
            window.requestAnimationFrame(paintBars);
        }
    }

    function scrub(progressInStep) {
        if (!video || reduceMotion || current >= segments.length - 1) {
            return;
        }

        video.pause();
        const next = Math.min(segments[current] + (segments[current + 1] - segments[current]) * progressInStep, segmentEnd());

        if (!autoScrolling && Math.abs(next - target) > 0.01) {
            scrolly.classList.add("is-ff");
            scrolly.classList.toggle("is-rw", next < target);
        }

        target = next;

        if (!easing) {
            easing = true;
            window.requestAnimationFrame(glide);
        }
    }

    function playOn() {
        scrolling = false;
        autoScrolling = false;
        scrolly.classList.remove("is-ff", "is-rw");

        if (!video || reduceMotion || !inView || current >= segments.length - 1) {
            return;
        }

        // Landed in a new step: start its part from the beginning.
        if (video.currentTime < segments[current] - 0.1 || video.currentTime > segmentEnd()) {
            video.currentTime = segments[current];
            shown = target = segments[current];
        }

        if (video.currentTime < segmentEnd() - 0.05) {
            video.play().catch(() => {});
            window.requestAnimationFrame(holdAtEnd);
        } else {
            advance();
        }
    }

    // While playing, stop right at the end of this step's part, so it never runs into the next one.
    function holdAtEnd() {
        if (video.paused) {
            return;
        }

        if (video.currentTime >= segmentEnd()) {
            video.pause();
            video.currentTime = segmentEnd();
            advance();
            return;
        }

        window.requestAnimationFrame(holdAtEnd);
    }

    if (video) {
        video.addEventListener("timeupdate", () => {
            if (!scrolling) {
                // Remember where playing got to, so the next scroll carries on smoothly from here.
                shown = video.currentTime;
                target = shown;
            }
        });
    }

    function update() {
        queued = false;
        const vh = document.documentElement.clientHeight || window.innerHeight;
        const box = scrolly.getBoundingClientRect();
        inView = box.top < vh * 0.85 && box.bottom > vh * 0.15;

        if (inView) {
            scrolly.classList.add("is-in");
            startPainting();
        } else if (video) {
            video.pause();
        }

        const travel = Math.max(1, box.height - vh);
        const progress = Math.min(Math.max(-box.top / travel, 0), 0.999) * count;
        const step = Math.floor(progress);
        show(step);

        // While the page glides on by itself, leave the video alone (it carries on into the next part).
        // Only scrub once the phone is pinned in place (not while it's still coming up the page).
        if (scrolling && !autoScrolling && box.top <= 1) {
            scrub(progress - step);
        }
    }

    function onScroll() {
        scrolling = true;
        window.clearTimeout(advanceTimer);
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(playOn, 160);

        if (!queued) {
            queued = true;
            window.requestAnimationFrame(update);
        }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => window.requestAnimationFrame(update));
    update();
    window.setTimeout(playOn, 400);
})();

(function () {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }

    const fly = document.querySelector(".gs-layer--fly");

    if (!fly) {
        return;
    }

    let queued = false;

    const phoneLayout = window.matchMedia("(max-width: 768px)");

    function update() {
        queued = false;

        // On phones the butterfly sits in the page under Play now and just scrolls away normally.
        if (phoneLayout.matches) {
            fly.style.transform = "";
            fly.style.filter = "";
            fly.style.opacity = "";
            return;
        }

        const y = Math.max(0, window.scrollY);
        const vh = document.documentElement.clientHeight || window.innerHeight;
        // 0 at the top, 1 after scrolling 90% of a screen (was 40%, slowed Dec 2026); eased so it starts and ends gently.
        const raw = Math.min(y / (vh * 0.9), 1);
        const t = raw * raw * (3 - 2 * raw);

        // Dec 2026: the butterfly softly blurs and fades away in place, drifting up a little faster than
        // the page (it used to fly off up and to the right, tilting). To revert, put back:
        // fly.style.transform = `translate3d(${y * 0.12}px, ${-y * 0.5}px, 0) rotate(${-8 * Math.min(y / vh, 1.5)}deg)`;
        fly.style.transform = `translate3d(0, ${-y * 0.18}px, 0) scale(${1 + t * 0.05})`;
        fly.style.filter = t > 0.001 ? `blur(${(t * 14).toFixed(2)}px)` : "";
        fly.style.opacity = (1 - t).toFixed(3);
    }

    function queue() {
        if (!queued) {
            queued = true;
            window.requestAnimationFrame(update);
        }
    }

    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    update();
})();

// Dec 2026: the QR card's right panel plays the app while it's open (hover or keyboard focus).
(function () {
    const card = document.querySelector(".gs-qr");
    const video = card && card.querySelector(".gs-qr__video");

    if (!video) {
        return;
    }

    let started = false;

    const open = () => {
        // The recording opens on an empty board, so the first open starts a few seconds in.
        if (!started) {
            started = true;
            video.currentTime = 5;
        }
        const playing = video.play();
        if (playing && playing.catch) {
            playing.catch(() => {});
        }
    };
    const close = () => video.pause();

    card.addEventListener("mouseenter", open);
    card.addEventListener("focus", open);
    card.addEventListener("mouseleave", close);
    card.addEventListener("blur", close);
})();
