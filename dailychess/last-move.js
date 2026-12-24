// Last Move page: the first screen's board and hand, and friends' links. The phone below uses garden-sweeper.js.

// On (Dec 24, 2026): "Play now", Download and the badges link to the App Store.
// Off: Play now scrolls down to the app playing, and the badges say "Coming soon to the App Store".
const LIVE = true;
const STORE = "https://apps.apple.com/app/id6850455709";

const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

(function () {
    document.querySelectorAll("[data-store]").forEach((link) => {
        link.href = LIVE ? STORE : "#playing";
        const line = link.querySelector(".app-store-badge__line");

        if (line && !LIVE) {
            line.textContent = "Coming soon to the";
            link.setAttribute("aria-label", "Coming soon to the App Store");
        }
    });
})();

// Keep the first screen fitted when a computer's window changes size (phones stay put, or it would jump as the bars hide).
window.addEventListener("resize", () => {
    if (window.innerWidth > 768) {
        document.documentElement.style.setProperty("--top-screen-height", Math.round(window.innerHeight) + "px");
    }
});

// The squares: three rows, every other one inked, drawn in from the middle outwards.
(function () {
    const board = document.querySelector(".lm-squares");
    const half = 11;

    for (let row = -1; row <= 1; row += 1) {
        for (let col = -half; col <= half; col += 1) {
            if ((row + col) % 2 === 0) {
                continue;
            }

            const square = new Image();
            square.src = `/dailychess/art/square-${((col + half) * 2 + row + 1) % 2 + 1}.webp`;
            square.alt = "";
            square.className = "lm-square";
            square.style.left = `calc(var(--u) * ${col * 133 - 63})`;
            square.style.top = `calc(var(--u) * ${row * 131 - 58})`;
            // The middle row's strokes lean the other way, as in the drawing.
            square.style.transform = row === 0 ? "scaleX(-1)" : "";
            square.style.setProperty("--d", `${0.35 + Math.abs(col) * 0.07 + (row + 1) * 0.05}s`);
            board.append(square);
        }
    }
})();

// The hand: brings a piece in, sets it down, lets go and rests. After a while it takes that one away and brings the next.
(function () {
    const top = document.querySelector(".lm-top");
    const arm = document.querySelector(".lm-arm");
    const piece = document.querySelector(".lm-piece");
    const pieces = ["wQ", "bR", "wN", "bK", "bB"];

    if (calm) {
        return;
    }

    const at = (x, y, turn) => `translate(calc(var(--u) * ${x}), calc(var(--u) * ${y})) rotate(${turn}deg)`;
    const OFF = [-1500, -90, -7];
    const LIFT = [0, -56, -3];
    const DOWN = [0, 0, 0];
    // On a phone it rests a little nearer, so more of the hand shows.
    const REST = [window.innerWidth > 768 ? -342 : -285, 212, 6];
    const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
    const BOTH = "cubic-bezier(0.65, 0, 0.25, 1)";
    const wait = (ms) => new Promise((done) => window.setTimeout(done, ms));

    // Move an element from where it is to a new place, and leave it there.
    function move(el, to, ms, easing) {
        const from = el.style.transform;
        el.style.transform = at(...to);
        return el.animate([{ transform: from }, { transform: el.style.transform }], { duration: ms, easing }).finished;
    }

    const together = (to, ms, easing) => Promise.all([move(arm, to, ms, easing), move(piece, to, ms, easing)]);

    async function place() {
        await together(LIFT, 1150, OUT);
        await together(DOWN, 190, "ease-out");
        await wait(160);
        await move(arm, REST, 950, BOTH);
    }

    async function take() {
        await move(arm, DOWN, 800, BOTH);
        await wait(120);
        await together(LIFT, 240, "ease-out");
        await together(OFF, 850, "cubic-bezier(0.55, 0, 0.8, 0.4)");
    }

    // Hold still while the page is hidden or the first screen is scrolled away.
    let seen = true;
    new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; }, { threshold: 0.25 }).observe(top);

    async function whenSeen() {
        while (!seen || document.hidden) {
            await wait(400);
        }
    }

    (async function () {
        arm.style.transform = piece.style.transform = at(...OFF);
        await Promise.all([arm, piece].map((img) => img.decode().catch(() => {})));
        await wait(650);
        await place();

        for (let next = 1; ; next += 1) {
            await wait(3400);
            await whenSeen();
            await take();
            piece.src = `/dailychess/art/piece-${pieces[next % pieces.length]}.webp`;
            await piece.decode().catch(() => {});
            await wait(250);
            await place();
        }
    })();
})();

// Scrolling: the hand draws back to the left, and the squares slide a little the other way.
(function () {
    const away = document.querySelector(".lm-away");
    const board = document.querySelector(".lm-squares");

    if (calm) {
        return;
    }

    let queued = false;

    function update() {
        queued = false;
        const t = Math.min(Math.max(window.scrollY / window.innerHeight, 0), 1);
        away.style.transform = `translate3d(${(-60 * t).toFixed(2)}vw, 0, 0)`;
        board.style.transform = `translate3d(${(12 * t).toFixed(2)}vw, 0, 0)`;
    }

    window.addEventListener("scroll", () => {
        if (!queued) {
            queued = true;
            window.requestAnimationFrame(update);
        }
    }, { passive: true });
    update();
})();

// A day's link is ?d=yyyy-MM-dd: show that day, and dare the visitor to find it too.
// A challenge carries their time (&beat=, in hundredths) and maybe their name (&from=). A plain invite carries the name.
(function () {
    const q = new URLSearchParams(location.search);
    const day = (q.get("d") || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const from = (q.get("from") || "").trim().slice(0, 24);

    if (!day && !from) {
        return;
    }

    const box = document.querySelector(".lm-dare");
    const text = box.querySelector(".lm-dare__line");
    const open = document.querySelectorAll("[data-open]");
    let link = "dailychess://invite?from=" + encodeURIComponent(from);

    if (day) {
        const date = new Date(+day[1], +day[2] - 1, +day[3])
            .toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
        const beat = parseInt(q.get("beat") || "", 10);
        const who = from || "A friend";
        const s = Math.floor(beat / 100);
        box.querySelector(".lm-dare__day").textContent = date;
        text.textContent = beat > 0
            ? `${who} found the mate in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}. Can you beat it?`
            : `${who} found this mate. Can you?`;
        link = "dailychess://d/" + day[0] + location.search;
    } else {
        text.textContent = `${from} invited you to play.`;
    }

    open.forEach((el) => { el.href = link; });
    box.hidden = false;
    document.querySelector(".lm-open").hidden = false;
    document.querySelector(".lm-top").classList.add("is-dare");
})();
