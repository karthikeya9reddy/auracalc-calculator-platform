const gsap = window.gsap;
const ScrollTrigger = window.ScrollTrigger;
const plate = document.querySelector(".instrument-plate");
const mark = plate.querySelector(".dial-mark");
const controls = [...document.querySelectorAll("[data-pick]")];
const notes = [...document.querySelectorAll("[data-instrument]")];
const motions = matchMedia("(prefers-reduced-motion: no-preference)");
const glyphs = ["∠", "⇄", "ƒ"];
let active = -1;

function updatePlate(index) {
  if (index === active) return;
  active = index;
  mark.textContent = glyphs[index];
  controls.forEach((link, position) => {
    if (position === index) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  if (!gsap || !motions.matches) return;
  gsap.fromTo(
    mark,
    { rotateY: -55, x: 14, opacity: 0.6 },
    {
      rotateY: 0,
      x: 0,
      opacity: 1,
      duration: 0.5,
      ease: "expo.out",
      overwrite: true,
      clearProps: "all",
    },
  );
  gsap.fromTo(
    plate.querySelector(".dial-ring"),
    { rotate: -32 },
    {
      rotate: -14,
      duration: 0.65,
      ease: "power3.out",
      overwrite: true,
      clearProps: "all",
    },
  );
}

for (const [index, link] of controls.entries()) {
  link.addEventListener("click", () => updatePlate(index));
}

const wideViewport = matchMedia("(min-width: 721px)");
let noteObserver;

function observeNotes() {
  noteObserver?.disconnect();
  if (!wideViewport.matches) return;
  const scanLine = 132;
  noteObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries.find((entry) => entry.isIntersecting);
      if (visible) updatePlate(Number(visible.target.dataset.instrument));
    },
    {
      rootMargin: `-${scanLine}px 0px -${Math.max(0, innerHeight - scanLine - 3)}px 0px`,
    },
  );
  notes.forEach((note) => noteObserver.observe(note));
}

window.addEventListener("resize", observeNotes);
observeNotes();
updatePlate(0);

function setupMotion() {
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const media = gsap.matchMedia();
  media.add("(prefers-reduced-motion: no-preference)", () => {
    const cover = document.querySelector(".cover");
    gsap.from(cover.querySelectorAll(".type-window > span"), {
      yPercent: 108,
      duration: 0.84,
      ease: "expo.out",
      stagger: 0.11,
      clearProps: "transform",
    });
    gsap.to(".cover-art img", {
      yPercent: 9,
      ease: "none",
      scrollTrigger: {
        trigger: cover,
        start: "top top",
        end: "bottom top",
        scrub: 0.36,
      },
    });
    gsap.fromTo(
      ".register-track",
      { xPercent: 14 },
      {
        xPercent: -14,
        ease: "none",
        scrollTrigger: {
          trigger: ".register",
          start: "top bottom",
          end: "bottom top",
          scrub: 0.4,
        },
      },
    );
    for (const heading of document.querySelectorAll(
      ".index h2, .instruments h2, .close h2",
    )) {
      gsap.from(heading.firstElementChild, {
        yPercent: 58,
        duration: 0.72,
        ease: "power4.out",
        clearProps: "transform",
        scrollTrigger: { trigger: heading, start: "top 89%", once: true },
      });
    }
  });
}

if (document.readyState === "complete") setupMotion();
else window.addEventListener("load", setupMotion, { once: true });
