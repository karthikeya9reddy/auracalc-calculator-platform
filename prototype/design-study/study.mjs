import { rectangleArea } from "/catalog/public/rectangle-area.mjs";
import {
  CalculationError,
  executeCalculation,
} from "/src/calculation-core/index.mjs";

const main = document.querySelector("main");
const opening = document.querySelector(".opening");
const directory = document.querySelector("#directory");
const workspace = document.querySelector("#workspace");
const directionControls = [
  ...document.querySelectorAll("button[data-direction]"),
];
const motionPreference = matchMedia("(prefers-reduced-motion: no-preference)");
const gsap = window.gsap;
const scrollTrigger = window.ScrollTrigger;
let directionMotion;

if (gsap && scrollTrigger) gsap.registerPlugin(scrollTrigger);

function setDirection(direction) {
  const sections = {
    atlas: [opening, directory, workspace],
    press: [opening, directory, workspace],
    bench: [workspace, opening, directory],
    survey: [directory, opening, workspace],
  };

  document.documentElement.dataset.direction = direction;
  main.append(...sections[direction]);
  directionControls.forEach((button) =>
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.direction === direction),
    ),
  );
  applyDirectionMotion();
}

function applyDirectionMotion() {
  directionMotion?.revert();
  if (!gsap || !scrollTrigger || !motionPreference.matches) return;

  const direction = document.documentElement.dataset.direction;
  const motion = {
    atlas: { edge: "inset(0 100% 0 0)", drift: -24, entry: { x: -16 } },
    press: { edge: "inset(0 0 100% 0)", drift: -32, entry: { y: 22 } },
    bench: { edge: "inset(50% 0 50% 0)", drift: -14, entry: { y: 11 } },
    survey: { edge: "inset(0 0 0 100%)", drift: -20, entry: { x: 18 } },
  }[direction];

  directionMotion = gsap.context(() => {
    const frame = opening.querySelector(".print-frame");
    gsap.fromTo(
      frame,
      { clipPath: motion.edge },
      {
        clipPath: "inset(0 0 0 0)",
        duration: 0.85,
        ease: "expo.out",
        scrollTrigger: { trigger: opening, start: "top 88%", once: true },
      },
    );
    gsap.fromTo(
      frame.querySelector("img"),
      { y: 0 },
      {
        y: motion.drift,
        ease: "none",
        scrollTrigger: {
          trigger: opening,
          start: "top top",
          end: "bottom top",
          scrub: 0.35,
        },
      },
    );

    for (const section of [opening, directory, workspace]) {
      const title = section.querySelector("h2");
      const entry =
        innerWidth <= 640 && motion.entry.x ? { y: 9 } : motion.entry;
      gsap.fromTo(
        title,
        { ...entry, opacity: 0.88 },
        {
          x: 0,
          y: 0,
          opacity: 1,
          duration: 0.65,
          ease: "power3.out",
          scrollTrigger: { trigger: title, start: "top 90%", once: true },
        },
      );
    }
  }, main);
  scrollTrigger.refresh();
}

for (const button of directionControls) {
  button.addEventListener("click", () =>
    setDirection(button.dataset.direction),
  );
}
motionPreference.addEventListener("change", applyDirectionMotion);
if (document.readyState === "complete") applyDirectionMotion();
else window.addEventListener("load", applyDirectionMotion, { once: true });

const tools = [
  {
    title: "Rectangle area",
    topic: "Geometry",
    symbol: "▱",
    description: "Use length and width to find the area and perimeter.",
    href: "#workspace",
  },
  {
    title: "Percentage change",
    topic: "Percentages",
    symbol: "%",
    description: "Compare an original amount with a new amount.",
    href: "/calculators/percentage-change/",
  },
  {
    title: "Average speed",
    topic: "Motion",
    symbol: "v",
    description: "Divide distance travelled by elapsed time.",
    href: "/calculators/average-speed/",
  },
  {
    title: "Unit converters",
    topic: "Conversion",
    symbol: "⇄",
    description: "Convert a value between compatible units.",
    href: "/converters/",
  },
  {
    title: "Scientific calculator",
    topic: "Keypad",
    symbol: "π",
    description: "Evaluate expressions, powers and trigonometric functions.",
    href: "/scientific/",
  },
  {
    title: "Formula Studio",
    topic: "Workspace",
    symbol: "ƒ",
    description: "Build a calculator from a formula and compare scenarios.",
    href: "/builder/",
  },
];

const toolInput = document.querySelector("#tool-filter");
const toolList = document.querySelector("#tool-list");
const toolStatus = document.querySelector("#tool-status");
const specimen = document.querySelector("#tool-specimen");
const specimenLink = document.querySelector("#specimen-link");
let activeTool = tools[0];
let visibleTools = [];

function animateUpdate(target, options) {
  if (!gsap || !motionPreference.matches) return;
  gsap.fromTo(target, options, {
    y: 0,
    opacity: 1,
    duration: 0.32,
    ease: "power3.out",
    overwrite: "auto",
    clearProps: "transform,opacity",
  });
}

function selectTool(tool, animate = false) {
  activeTool = tool;
  specimen.querySelector("#specimen-topic").textContent = tool.topic;
  specimen.querySelector("#specimen-title").textContent = tool.title;
  specimen.querySelector("#specimen-symbol").textContent = tool.symbol;
  specimen.querySelector("#specimen-copy").textContent = tool.description;
  specimenLink.href = tool.href;
  specimen.hidden = false;

  for (const [index, button] of [
    ...toolList.querySelectorAll("button"),
  ].entries()) {
    button.setAttribute("aria-pressed", String(visibleTools[index] === tool));
  }
  if (animate)
    animateUpdate(specimen.querySelector("#specimen-title"), {
      y: 8,
      opacity: 0.55,
    });
}

function renderTools() {
  const terms = toolInput.value.trim().toLowerCase().split(/\s+/);
  visibleTools = tools.filter((tool) => {
    const index = [tool.title, tool.topic, tool.description]
      .join(" ")
      .toLowerCase();
    return terms.every((term) => index.includes(term));
  });

  const rows = visibleTools.map((tool) => {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tool-row";
    const title = document.createElement("span");
    title.textContent = tool.title;
    const topic = document.createElement("small");
    topic.textContent = tool.topic;
    const arrow = document.createElement("span");
    arrow.textContent = "↗";
    arrow.setAttribute("aria-hidden", "true");
    button.append(title, topic, arrow);
    row.append(button);
    button.addEventListener("click", () => selectTool(tool, true));
    return row;
  });
  toolList.replaceChildren(...rows);

  const count = visibleTools.length;
  toolStatus.textContent =
    count === 1 ? "1 tool found." : `${count} tools found.`;
  if (count) {
    selectTool(
      visibleTools.includes(activeTool) ? activeTool : visibleTools[0],
    );
  } else {
    specimen.hidden = true;
    const empty = document.createElement("li");
    empty.className = "no-tools";
    empty.textContent = "No tools match. Try area, speed or units.";
    toolList.append(empty);
  }
}
toolInput.addEventListener("input", renderTools);
renderTools();

const form = document.querySelector("#rectangle-form");
const status = document.querySelector("#calc-status");
const fieldInputs = ["length", "width"].map((id) => ({
  id,
  value: form.querySelector("#" + id),
  unit: form.querySelector("#" + id + "-unit"),
}));
const area = document.querySelector("#area");
const perimeter = document.querySelector("#perimeter");
const diagram = document.querySelector(".rectangle-diagram");
const formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const inputs = Object.fromEntries(
    fieldInputs.map((field) => [
      field.id,
      { value: field.value.value, unit: field.unit.value },
    ]),
  );
  try {
    const { outputs, intermediates } = executeCalculation(
      rectangleArea,
      inputs,
    );
    const { lengthMetres, widthMetres } = intermediates;
    const longest = Math.max(lengthMetres, widthMetres) || 1;
    diagram.style.setProperty(
      "--diagram-length",
      `max(2px, ${(lengthMetres / longest) * 112}px)`,
    );
    diagram.style.setProperty(
      "--diagram-width",
      `max(2px, ${(widthMetres / longest) * 112}px)`,
    );
    area.value = formatter.format(outputs.area.value) + " m²";
    perimeter.value = formatter.format(outputs.perimeter.value) + " m";
    status.textContent = "";
    animateUpdate(area, { y: 6, opacity: 0.65 });
  } catch (error) {
    if (!(error instanceof CalculationError)) throw error;
    area.value = "—";
    perimeter.value = "—";
    status.textContent = error.message;
  }
});

function clearResult() {
  if (area.value !== "—") {
    area.value = "—";
    perimeter.value = "—";
    diagram.style.removeProperty("--diagram-length");
    diagram.style.removeProperty("--diagram-width");
    status.textContent = "Dimensions changed. Calculate to update.";
  } else {
    status.textContent = "";
  }
}
form.addEventListener("input", clearResult);
