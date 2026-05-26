type RoundingMode = "ceil" | "round" | "floor";

interface GradeBand {
  id: string;
  label: string;
  minPercent: number;
  maxPercent: number;
}

interface SelfTest {
  name: string;
  pass: boolean;
}

type PresetId = "lzk" | "klassenarbeit";

interface GradePreset {
  id: PresetId;
  name: string;
  maxPoints: number;
}

interface Inputs {
  maxPoints: HTMLInputElement;
  achievedPoints: HTMLInputElement;
  pointsSlider: HTMLInputElement;
  presetMenuButton: HTMLButtonElement;
  presetMenu: HTMLElement;
  addBand: HTMLButtonElement;
  presetLzk: HTMLButtonElement;
  presetKlassenarbeit: HTMLButtonElement;
  roundingModes: NodeListOf<HTMLInputElement>;
}

interface Outputs {
  pointsReadout: HTMLOutputElement;
  gradeResult: HTMLElement;
  percentResult: HTMLElement;
  pointsResult: HTMLElement;
  validationPanel: HTMLElement;
  bandsContainer: HTMLElement;
  selfTests: HTMLElement;
}

interface AppState {
  maxPoints: number;
  achievedPoints: number;
  roundingMode: RoundingMode;
  gradeBands: GradeBand[];
  nextId: number;
}

const gradePresets: GradePreset[] = [
  { id: "lzk", name: "LZK", maxPoints: 16 },
  { id: "klassenarbeit", name: "Klassenarbeit", maxPoints: 48 },
];

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);

  if (!(element instanceof HTMLElement)) {
    throw new Error(`Missing element #${id}`);
  }

  return element as T;
}

function createDefaultGradeBands(): GradeBand[] {
  return [
    { id: "grade-1", label: "1", minPercent: 95, maxPercent: 100 },
    { id: "grade-1minus", label: "1-", minPercent: 90, maxPercent: 94 },
    { id: "grade-2plus", label: "2+", minPercent: 85, maxPercent: 89 },
    { id: "grade-2", label: "2", minPercent: 80, maxPercent: 84 },
    { id: "grade-2minus", label: "2-", minPercent: 75, maxPercent: 79 },
    { id: "grade-3plus", label: "3+", minPercent: 70, maxPercent: 74 },
    { id: "grade-3", label: "3", minPercent: 65, maxPercent: 69 },
    { id: "grade-3minus", label: "3-", minPercent: 60, maxPercent: 64 },
    { id: "grade-4plus", label: "4+", minPercent: 55, maxPercent: 59 },
    { id: "grade-4", label: "4", minPercent: 50, maxPercent: 54 },
    { id: "grade-5", label: "5", minPercent: 20, maxPercent: 49 },
    { id: "grade-6", label: "6", minPercent: 0, maxPercent: 19 },
  ];
}

function findPreset(id: PresetId): GradePreset {
  const preset = gradePresets.find((entry) => entry.id === id);

  if (!preset) {
    throw new Error(`Missing preset ${id}`);
  }

  return preset;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function toNumber(value: string | number, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function roundToInt(value: string | number): number {
  return Math.round(toNumber(value, 0));
}

function pointsFromPercent(percent: number, maxPoints: number, mode: RoundingMode = "ceil"): number {
  const raw = (toNumber(percent, 0) / 100) * toNumber(maxPoints, 0);

  if (mode === "floor") {
    return Math.floor(raw);
  }

  if (mode === "round") {
    return Math.round(raw);
  }

  return Math.ceil(raw);
}

function maxPointsFromPercent(percent: number, maxPoints: number): number {
  const safePercent = clamp(toNumber(percent, 0), 0, 100);
  return Math.floor((safePercent / 100) * toNumber(maxPoints, 0));
}

function sortBands(bands: GradeBand[]): GradeBand[] {
  return [...bands].sort((a, b) => toNumber(b.maxPercent) - toNumber(a.maxPercent));
}

function detectGrade(percent: number, bands: GradeBand[]): GradeBand | null {
  return (
    sortBands(bands).find(
      (band) => percent >= toNumber(band.minPercent) && percent <= toNumber(band.maxPercent),
    ) ?? null
  );
}

function validateBands(bands: GradeBand[], maxPoints: number): string[] {
  const issues: string[] = [];
  const sortedBands = sortBands(bands);

  if (toNumber(maxPoints) <= 0) {
    issues.push("Die maximale Punktzahl muss groesser als 0 sein.");
  }

  sortedBands.forEach((band) => {
    const min = toNumber(band.minPercent);
    const max = toNumber(band.maxPercent);

    if (min > max) {
      issues.push(`Bei Note ${band.label} ist die Untergrenze groesser als die Obergrenze.`);
    }

    if (min < 0 || max > 100) {
      issues.push(`Die Prozentwerte fuer ${band.label} muessen zwischen 0 und 100 liegen.`);
    }
  });

  for (let index = 0; index < sortedBands.length - 1; index += 1) {
    const current = sortedBands[index];
    const next = sortedBands[index + 1];

    if (current && next && toNumber(current.minPercent) <= toNumber(next.maxPercent)) {
      issues.push(
        `Die Bereiche ${current.label} und ${next.label} ueberschneiden sich oder sind nicht sauber getrennt.`,
      );
    }
  }

  const highest = sortedBands[0];
  const lowest = sortedBands[sortedBands.length - 1];

  if (highest && toNumber(highest.maxPercent) !== 100) {
    issues.push("Der hoechste Bereich sollte bei 100% enden.");
  }

  if (lowest && toNumber(lowest.minPercent) !== 0) {
    issues.push("Der niedrigste Bereich sollte bei 0% beginnen.");
  }

  return issues;
}

function runSelfTests(): SelfTest[] {
  const bands = createDefaultGradeBands();

  return [
    {
      name: "95% ergibt Note 1",
      pass: detectGrade(95, bands)?.label === "1",
    },
    {
      name: "94% ergibt Note 1-",
      pass: detectGrade(94, bands)?.label === "1-",
    },
    {
      name: "89% ergibt Note 2+",
      pass: detectGrade(89, bands)?.label === "2+",
    },
    {
      name: "54% ergibt Note 4",
      pass: detectGrade(54, bands)?.label === "4",
    },
    {
      name: "49% ergibt Note 5",
      pass: detectGrade(49, bands)?.label === "5",
    },
    {
      name: "19% ergibt Note 6",
      pass: detectGrade(19, bands)?.label === "6",
    },
    {
      name: "Mindestpunkte bei 95% von 37 mit Aufrunden sind 36",
      pass: pointsFromPercent(95, 37, "ceil") === 36,
    },
    {
      name: "Maximalpunkte bei 54% von 100 sind 54",
      pass: maxPointsFromPercent(54, 100) === 54,
    },
    {
      name: "Standardbereiche sind gueltig",
      pass: validateBands(bands, 100).length === 0,
    },
  ];
}

function createNumberInput(value: number, label: string, onChange: (value: string) => void): HTMLElement {
  const wrapper = document.createElement("label");
  const text = document.createElement("span");
  const input = document.createElement("input");

  text.textContent = label;
  input.type = "number";
  input.min = "0";
  input.max = "100";
  input.value = String(value);
  input.addEventListener("input", () => onChange(input.value));

  wrapper.append(text, input);
  return wrapper;
}

function renderValidation(outputs: Outputs, issues: string[]): void {
  outputs.validationPanel.textContent = "";
  outputs.validationPanel.className = `validation-panel ${issues.length > 0 ? "warning" : "valid"}`;

  if (issues.length === 0) {
    outputs.validationPanel.textContent = "Die Notenbereiche sind konsistent definiert.";
    return;
  }

  const title = document.createElement("strong");
  const list = document.createElement("ul");

  title.textContent = "Pruefe die Notenbereiche";

  issues.forEach((issue) => {
    const item = document.createElement("li");
    item.textContent = issue;
    list.append(item);
  });

  outputs.validationPanel.append(title, list);
}

function renderBands(
  state: AppState,
  outputs: Outputs,
  updateBand: (id: string, field: keyof GradeBand, value: string) => void,
  removeBand: (id: string) => void,
): void {
  outputs.bandsContainer.textContent = "";

  sortBands(state.gradeBands).forEach((band) => {
    const row = document.createElement("article");
    const pointBadge = document.createElement("span");
    const removeButton = document.createElement("button");
    const minPoints = pointsFromPercent(band.minPercent, state.maxPoints, state.roundingMode);
    const maxPointsBand = maxPointsFromPercent(band.maxPercent, state.maxPoints);

    row.className = "band-row";
    pointBadge.className = "point-badge";
    pointBadge.textContent = `${minPoints}-${maxPointsBand} Punkte`;

    removeButton.type = "button";
    removeButton.className = "text-button";
    removeButton.textContent = "Loeschen";
    removeButton.setAttribute("aria-label", `Notenbereich ${band.label} loeschen`);
    removeButton.addEventListener("click", () => removeBand(band.id));

    row.append(
      createNumberInputLabel(band.label, "Note", (value) => updateBand(band.id, "label", value)),
      createNumberInput(band.minPercent, "von %", (value) => updateBand(band.id, "minPercent", value)),
      createNumberInput(band.maxPercent, "bis %", (value) => updateBand(band.id, "maxPercent", value)),
      pointBadge,
      removeButton,
    );

    outputs.bandsContainer.append(row);
  });
}

function createNumberInputLabel(value: string, label: string, onChange: (value: string) => void): HTMLElement {
  const wrapper = document.createElement("label");
  const text = document.createElement("span");
  const input = document.createElement("input");

  text.textContent = label;
  input.type = "text";
  input.value = value;
  input.addEventListener("input", () => onChange(input.value));

  wrapper.append(text, input);
  return wrapper;
}

function renderSelfTests(outputs: Outputs): void {
  outputs.selfTests.textContent = "";

  runSelfTests().forEach((test) => {
    const item = document.createElement("article");
    const result = document.createElement("strong");
    const name = document.createElement("span");

    item.className = `test-card ${test.pass ? "pass" : "fail"}`;
    result.textContent = test.pass ? "Bestanden" : "Fehlgeschlagen";
    name.textContent = test.name;

    item.append(result, name);
    outputs.selfTests.append(item);
  });
}

function setPresetMenuOpen(inputs: Inputs, isOpen: boolean): void {
  inputs.presetMenu.hidden = !isOpen;
  inputs.presetMenuButton.setAttribute("aria-expanded", String(isOpen));
}

function render(state: AppState, inputs: Inputs, outputs: Outputs): void {
  const normalizedPoints = clamp(toNumber(state.achievedPoints, 0), 0, toNumber(state.maxPoints, 0));
  const percent = toNumber(state.maxPoints, 0) > 0 ? (normalizedPoints / toNumber(state.maxPoints, 0)) * 100 : 0;
  const detectedGrade = detectGrade(percent, state.gradeBands);
  const validation = validateBands(state.gradeBands, state.maxPoints);

  inputs.maxPoints.value = String(state.maxPoints);
  inputs.achievedPoints.value = String(normalizedPoints);
  inputs.pointsSlider.max = String(Math.max(1, toNumber(state.maxPoints, 100)));
  inputs.pointsSlider.value = String(normalizedPoints);

  outputs.pointsReadout.value = `${normalizedPoints} / ${state.maxPoints}`;
  outputs.gradeResult.textContent = detectedGrade?.label ?? "-";
  outputs.percentResult.textContent = `${percent.toFixed(2)}%`;
  outputs.pointsResult.textContent = String(normalizedPoints);

  inputs.roundingModes.forEach((input) => {
    input.checked = input.value === state.roundingMode;
  });

  renderValidation(outputs, validation);
}

function main(): void {
  const inputs: Inputs = {
    maxPoints: getElement<HTMLInputElement>("maxPoints"),
    achievedPoints: getElement<HTMLInputElement>("achievedPoints"),
    pointsSlider: getElement<HTMLInputElement>("pointsSlider"),
    presetMenuButton: getElement<HTMLButtonElement>("resetDefaults"),
    presetMenu: getElement("presetMenu"),
    addBand: getElement<HTMLButtonElement>("addBand"),
    presetLzk: getElement<HTMLButtonElement>("presetLzk"),
    presetKlassenarbeit: getElement<HTMLButtonElement>("presetKlassenarbeit"),
    roundingModes: document.querySelectorAll<HTMLInputElement>('input[name="roundingMode"]'),
  };

  const outputs: Outputs = {
    pointsReadout: getElement<HTMLOutputElement>("pointsReadout"),
    gradeResult: getElement("gradeResult"),
    percentResult: getElement("percentResult"),
    pointsResult: getElement("pointsResult"),
    validationPanel: getElement("validationPanel"),
    bandsContainer: getElement("bandsContainer"),
    selfTests: getElement("selfTests"),
  };

  let state: AppState = {
    maxPoints: findPreset("klassenarbeit").maxPoints,
    achievedPoints: findPreset("klassenarbeit").maxPoints,
    roundingMode: "ceil",
    gradeBands: createDefaultGradeBands(),
    nextId: 1,
  };

  const commit = (): void => {
    render(state, inputs, outputs);
    renderBands(state, outputs, updateBand, removeBand);
  };

  const setState = (updater: (previous: AppState) => AppState): void => {
    state = updater(state);
    commit();
  };

  function updateBand(id: string, field: keyof GradeBand, value: string): void {
    setState((previous) => ({
      ...previous,
      gradeBands: previous.gradeBands.map((band) => {
        if (band.id !== id) {
          return band;
        }

        return {
          ...band,
          [field]: field.endsWith("Percent") ? clamp(roundToInt(value), 0, 100) : value,
        };
      }),
    }));
  }

  function removeBand(id: string): void {
    setState((previous) => ({
      ...previous,
      gradeBands: previous.gradeBands.filter((band) => band.id !== id),
    }));
  }

  inputs.maxPoints.addEventListener("input", () => {
    setState((previous) => {
      const maxPoints = Math.max(1, roundToInt(inputs.maxPoints.value));
      return {
        ...previous,
        maxPoints,
        achievedPoints: clamp(previous.achievedPoints, 0, maxPoints),
      };
    });
  });

  inputs.achievedPoints.addEventListener("input", () => {
    setState((previous) => ({
      ...previous,
      achievedPoints: clamp(roundToInt(inputs.achievedPoints.value), 0, previous.maxPoints),
    }));
  });

  inputs.pointsSlider.addEventListener("input", () => {
    setState((previous) => ({
      ...previous,
      achievedPoints: clamp(roundToInt(inputs.pointsSlider.value), 0, previous.maxPoints),
    }));
  });

  inputs.roundingModes.forEach((input) => {
    input.addEventListener("change", () => {
      if (input.checked) {
        setState((previous) => ({
          ...previous,
          roundingMode: input.value as RoundingMode,
        }));
      }
    });
  });

  inputs.addBand.addEventListener("click", () => {
    setState((previous) => ({
      ...previous,
      gradeBands: [
        ...previous.gradeBands,
        {
          id: `new-grade-${previous.nextId}`,
          label: "Neue Note",
          minPercent: 0,
          maxPercent: 0,
        },
      ],
      nextId: previous.nextId + 1,
    }));
  });

  function applyPreset(id: PresetId): void {
    const preset = findPreset(id);

    setState((previous) => ({
      ...previous,
      maxPoints: preset.maxPoints,
      achievedPoints: clamp(previous.achievedPoints, 0, preset.maxPoints),
      gradeBands: createDefaultGradeBands(),
      nextId: 1,
    }));

    setPresetMenuOpen(inputs, false);
  }

  inputs.presetLzk.addEventListener("click", () => applyPreset("lzk"));
  inputs.presetKlassenarbeit.addEventListener("click", () => applyPreset("klassenarbeit"));

  inputs.presetMenuButton.addEventListener("click", () => {
    setPresetMenuOpen(inputs, inputs.presetMenu.hidden);
  });

  document.addEventListener("click", (event) => {
    const target = event.target;

    if (
      target instanceof Node &&
      !inputs.presetMenu.contains(target) &&
      !inputs.presetMenuButton.contains(target)
    ) {
      setPresetMenuOpen(inputs, false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setPresetMenuOpen(inputs, false);
      inputs.presetMenuButton.focus();
    }
  });

  renderSelfTests(outputs);
  commit();
}

main();
