// HSC GPA Calculator - Main JavaScript File
// Vanilla JS with LocalStorage persistence
// Official Bangladesh HSC grading scale (5.00) + 4th subject bonus rule
// GPA = (sum of 6 main subjects' grade points + 4th subject bonus) / 6, capped at 5.00

// ==============================================
// CONSTANTS & CONFIGURATION
// ==============================================

const HSC_GRADE_MAPPING = {
  "A+": { gpa: 5.0, minPct: 80 },
  A: { gpa: 4.0, minPct: 70 },
  "A-": { gpa: 3.5, minPct: 60 },
  B: { gpa: 3.0, minPct: 50 },
  C: { gpa: 2.0, minPct: 40 },
  D: { gpa: 1.0, minPct: 33 },
  F: { gpa: 0.0, minPct: 0 },
};

const GROUP_PRESETS = {
  science: {
    name: "Science (বিজ্ঞান)",
    info: "Science: 6 main subjects + Higher Mathematics as 4th subject. A+ (5.00), A (4.00), A- (3.50), B (3.00), C (2.00), D (1.00), F (0.00)",
    compulsory: ["Bangla (বাংলা)", "English", "ICT (তথ্য ও যোগাযোগ প্রযুক্তি)"],
    groupSubjects: ["Physics (পদার্থবিজ্ঞান)", "Chemistry (রসায়ন)", "Biology (জীববিজ্ঞান)"],
    fourth: "Higher Mathematics (উচ্চতর গণিত)",
  },
  humanities: {
    name: "Humanities (মানবিক)",
    info: "Humanities: 6 main subjects + Logic as 4th subject. A+ (5.00), A (4.00), A- (3.50), B (3.00), C (2.00), D (1.00), F (0.00)",
    compulsory: ["Bangla (বাংলা)", "English", "ICT (তথ্য ও যোগাযোগ প্রযুক্তি)"],
    groupSubjects: ["History (ইতিহাস)", "Civics and Good Governance (পৌরনীতি ও সুশাসন)", "Economics (অর্থনীতি)"],
    fourth: "Logic (যুক্তিবিদ্যা)",
  },
  business: {
    name: "Business Studies (ব্যবসায় শিক্ষা)",
    info: "Business Studies: 6 main subjects + Statistics as 4th subject. A+ (5.00), A (4.00), A- (3.50), B (3.00), C (2.00), D (1.00), F (0.00)",
    compulsory: ["Bangla (বাংলা)", "English", "ICT (তথ্য ও যোগাযোগ প্রযুক্তি)"],
    groupSubjects: ["Accounting (হিসাববিজ্ঞান)", "Finance, Banking and Insurance (ফিন্যান্স, ব্যাংকিং ও বীমা)", "Business Organization and Management (ব্যবসায় সংগঠন ও ব্যবস্থাপনা)"],
    fourth: "Statistics (পরিসংখ্যান)",
  },
};

function subjectPool(group) {
  const p = GROUP_PRESETS[group];
  return p ? p.groupSubjects.concat([p.fourth]) : [];
}

const STORAGE_KEYS = {
  subjects: "hscgpa_subjects",
  scenarios: "hscgpa_scenarios",
  group: "hscgpa_group",
  theme: "hscgpa_theme",
  mode: "hscgpa_mode",
};

// ==============================================
// GLOBAL STATE
// ==============================================

let subjects = []; // 7 fixed slots: 6 main + 1 fourth
let currentGroup = "science";
let entryMode = "grade"; // 'grade' | 'marks'
let scenarios = {};

// ==============================================
// UTILITY FUNCTIONS
// ==============================================

function parseNumber(value, defaultValue = 0) {
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
}

function formatGPA(gpa) {
  return parseNumber(gpa).toFixed(2);
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function showSimpleMessage(message, type = "info") {
  let statusEl = document.getElementById("simple-status");
  if (!statusEl) {
    statusEl = document.createElement("div");
    statusEl.id = "simple-status";
    statusEl.className =
      "fixed top-4 right-4 px-3 py-2 rounded text-sm font-medium transition-all duration-300 z-50";
    document.body.appendChild(statusEl);
  }

  const colors = {
    success: "bg-green-100 text-green-800 border border-green-200",
    error: "bg-red-100 text-red-800 border border-red-200",
    warning: "bg-yellow-100 text-yellow-800 border border-yellow-200",
    info: "bg-blue-100 text-blue-800 border border-blue-200",
  };

  statusEl.className = `fixed top-4 right-4 px-3 py-2 rounded text-sm font-medium transition-all duration-300 z-50 ${
    colors[type] || colors.info
  }`;
  statusEl.textContent = message;
  statusEl.style.display = "block";
  statusEl.style.opacity = "1";

  setTimeout(() => {
    statusEl.style.opacity = "0";
    setTimeout(() => {
      statusEl.style.display = "none";
    }, 300);
  }, 2500);
}

// ==============================================
// GRADE CONVERSION FUNCTIONS (HSC 5.00 scale)
// Fixed bands on percentage — never round a percentage up to the next grade.
// 79.5% is A, not A+.
// ==============================================

function percentageToGrade(pct) {
  const p = round2(parseNumber(pct));
  if (p >= 80) return "A+";
  if (p >= 70) return "A";
  if (p >= 60) return "A-";
  if (p >= 50) return "B";
  if (p >= 40) return "C";
  if (p >= 33) return "D";
  return "F";
}

function marksToGrade(marks, fullMarks) {
  const fm = parseNumber(fullMarks, 100);
  if (!fm || fm <= 0) return "F";
  return percentageToGrade((parseNumber(marks) / fm) * 100);
}

function gradeToGPA(grade) {
  const upperGrade = String(grade).toUpperCase().trim();
  return HSC_GRADE_MAPPING[upperGrade] ? HSC_GRADE_MAPPING[upperGrade].gpa : null;
}

function gpaToGrade(gpa) {
  const g = parseNumber(gpa);
  if (g >= 5) return "A+";
  if (g >= 4) return "A";
  if (g >= 3.5) return "A-";
  if (g >= 3) return "B";
  if (g >= 2) return "C";
  if (g >= 1) return "D";
  return "F";
}

// Accepts a letter grade ("A+"), marks ("85" or "85%"), or a GPA ("4.50").
// Returns { displayGrade, gpa, marks, mode } or throws.
function parseGradeInput(value) {
  const raw = String(value).trim();
  if (!raw) throw new Error("Grade is required");

  const upper = raw.toUpperCase();
  if (HSC_GRADE_MAPPING[upper]) {
    return { displayGrade: upper, gpa: HSC_GRADE_MAPPING[upper].gpa, marks: null, mode: "letter" };
  }

  const num = parseNumber(raw.replace("%", ""));
  if (isNaN(num)) throw new Error("Invalid grade: " + raw);

  if (raw.includes("%") || num > 5) {
    if (num < 0 || num > 100) throw new Error("Marks must be between 0 and 100");
    const grade = percentageToGrade(num);
    return { displayGrade: grade, gpa: HSC_GRADE_MAPPING[grade].gpa, marks: num, mode: "marks" };
  }

  if (num < 0 || num > 5) throw new Error("GPA must be between 0.00 and 5.00");
  return { displayGrade: gpaToGrade(num), gpa: num, marks: null, mode: "gpa" };
}

// ==============================================
// SUBJECT SLOTS (fixed HSC structure: 6 main + 1 fourth)
// ==============================================

function buildSlots(group, previous) {
  const preset = GROUP_PRESETS[group];
  const prevByName = {};
  (previous || []).forEach((s) => { prevByName[s.name] = s; });

  const mk = (name, isFourth, fullMarks, slotKind) => {
    const prev = prevByName[name];
    return {
      id: name + "-" + (isFourth ? "4th" : "main"),
      name: name,
      grade: prev ? prev.grade : null,
      marks: prev ? prev.marks : null,
      fullMarks: prev && prev.fullMarks ? prev.fullMarks : fullMarks,
      isFourth: !!isFourth,
      slotKind: slotKind,
    };
  };

  const slots = [
    mk(preset.compulsory[0], false, 200, "compulsory"),
    mk(preset.compulsory[1], false, 200, "compulsory"),
    mk(preset.compulsory[2], false, 100, "compulsory"),
    mk(preset.groupSubjects[0], false, 200, "group"),
    mk(preset.groupSubjects[1], false, 200, "group"),
    mk(preset.groupSubjects[2], false, 200, "group"),
    mk(preset.fourth, true, 200, "fourth"),
  ];
  return slots;
}

function loadGroupSlots(keepGrades) {
  subjects = buildSlots(currentGroup, keepGrades ? subjects : null);
  saveToStorage();
  renderSubjectsList();
  updateResults();
}

// ==============================================
// CALCULATION FUNCTIONS (official HSC formula)
// GPA = (sum of 6 main subjects' grade points + 4th subject bonus) / 6, capped at 5.00
// 4th subject bonus = max(0, 4th subject GPA - 2.00). Never divide by 7.
// Failing any MAIN subject means overall Fail. Failing the 4th subject alone does not fail you.
// ==============================================

// Effective grade point of one slot under the current entry mode.
function effectiveGPA(subject, mode) {
  const m = mode || entryMode;
  if (m === "marks") {
    if (subject.marks === null || subject.marks === undefined || subject.marks === "") return null;
    const fm = parseNumber(subject.fullMarks, 100);
    if (!fm || fm <= 0) return null;
    return gradeToGPA(marksToGrade(subject.marks, fm));
  }
  return subject.grade ? gradeToGPA(subject.grade) : null;
}

function effectiveGrade(subject, mode) {
  const m = mode || entryMode;
  if (m === "marks") {
    if (subject.marks === null || subject.marks === undefined || subject.marks === "") return null;
    const fm = parseNumber(subject.fullMarks, 100);
    if (!fm || fm <= 0) return null;
    return marksToGrade(subject.marks, fm);
  }
  return subject.grade || null;
}

function getMainSubjects(subjectList, mode) {
  return (subjectList || subjects).filter(
    (s) => !s.isFourth && effectiveGPA(s, mode) !== null && effectiveGPA(s, mode) !== undefined
  );
}

function getFourthSubject(subjectList, mode) {
  const list = subjectList || subjects;
  const f = list.find((s) => s.isFourth && s.name !== "None");
  if (!f) return null;
  const gpa = effectiveGPA(f, mode);
  return gpa === null || gpa === undefined ? null : f;
}

function getFourthBonus(subjectList, mode) {
  const fourth = getFourthSubject(subjectList, mode);
  if (!fourth) return 0;
  return Math.max(0, effectiveGPA(fourth, mode) - 2);
}

function computeHSC(subjectList, mode) {
  const list = subjectList || subjects;
  const m = mode || entryMode;
  const main = getMainSubjects(list, m);
  const mainSum = main.reduce((total, s) => total + effectiveGPA(s, m), 0);
  const failed = main.filter((s) => effectiveGPA(s, m) === 0);
  const fourth = getFourthSubject(list, m);
  const bonus = fourth ? Math.max(0, effectiveGPA(fourth, m) - 2) : 0;
  const complete = main.length === 6;

  return {
    complete: complete,
    mainCount: main.length,
    mainSum: round2(mainSum),
    mainGPA: main.length > 0 ? round2(mainSum / (complete ? 6 : main.length)) : null,
    failedNames: failed.map((s) => s.name),
    hasFailedMain: failed.length > 0,
    fourth: fourth,
    bonus: round2(bonus),
    finalGPA:
      complete && failed.length === 0 ? round2(Math.min(5.0, (mainSum + bonus) / 6)) : null,
  };
}

function hasFailedMainSubject(subjectList, mode) {
  return computeHSC(subjectList, mode).hasFailedMain;
}

function countUngraded(subjectList, mode) {
  const list = subjectList || subjects;
  const m = mode || entryMode;
  return list.filter((s) => effectiveGPA(s, m) === null || effectiveGPA(s, m) === undefined).length;
}

// ==============================================
// UI RENDERING FUNCTIONS
// ==============================================

function renderSubjectsList() {
  const container = document.getElementById("subjects-list");
  const template = document.getElementById("subject-row-template");
  if (!container || !template) return;

  const existingRows = container.querySelectorAll(".subject-row");
  existingRows.forEach((row) => row.remove());

  const fragment = document.createDocumentFragment();

  subjects.forEach((subject) => {
    const row = template.content.cloneNode(true);
    const rowElement = row.querySelector(".subject-row");

    const setText = (selector, value) => {
      row.querySelectorAll(selector).forEach((el) => { el.textContent = value; });
    };

    const nameCells = row.querySelectorAll(".subject-name-cell");
    const isNameSelect = subject.slotKind === "group" || subject.slotKind === "fourth";
    if (isNameSelect) {
      nameCells.forEach((cell) => {
        const select = document.createElement("select");
        select.className =
          "row-name-select modern-input modern-select w-full font-semibold text-gray-900 dark:text-white";
        select.setAttribute("aria-label", "Subject name");
        const options =
          subject.slotKind === "fourth"
            ? subjectPool(currentGroup).concat(["None"])
            : subjectPool(currentGroup);
        options.forEach((optName) => {
          const opt = document.createElement("option");
          opt.value = optName;
          opt.textContent = optName === "None" ? "None — no 4th subject" : optName;
          if (optName === subject.name) opt.selected = true;
          select.appendChild(opt);
        });
        select.addEventListener("change", () => {
          subject.name = select.value;
          if (select.value === "None") {
            subject.grade = null;
            subject.marks = null;
          }
          saveToStorage();
          renderSubjectsList();
          updateResults();
        });
        cell.innerHTML = "";
        cell.appendChild(select);
      });
      setText(".subject-name", subject.name === "None" ? "No 4th subject" : subject.name);
    } else {
      setText(".subject-name", subject.name);
    }

    if (subject.isFourth) {
      row.querySelectorAll(".fourth-badge-cell").forEach((b) => {
        b.innerHTML = '<span class="fourth-badge">4th Subject</span>';
      });
    }

    // Grade selects
    const gradeSelects = row.querySelectorAll(".row-grade-select");
    gradeSelects.forEach((sel) => {
      sel.value = subject.grade || "";
      sel.addEventListener("change", () => {
        if (!sel.value) {
          subject.grade = null;
          subject.marks = null;
        } else {
          subject.grade = sel.value;
          subject.marks = null;
        }
        gradeSelects.forEach((other) => { other.value = sel.value; });
        syncRowValues(row, subject);
        saveToStorage();
        updateResults();
      });
    });

    // Marks inputs + full-marks selects
    const marksInputs = row.querySelectorAll(".row-marks-input");
    const fullSelects = row.querySelectorAll(".row-fullmarks-select");
    marksInputs.forEach((inp) => {
      inp.value = subject.marks !== null && subject.marks !== undefined ? subject.marks : "";
      inp.addEventListener("input", () => {
        const raw = inp.value;
        if (raw === "" || raw === null) {
          subject.marks = null;
          subject.grade = null;
        } else {
          const marks = parseNumber(raw);
          const fm = parseNumber(subject.fullMarks, 100);
          if (!isNaN(marks) && marks >= 0 && marks <= fm) {
            subject.marks = marks;
            subject.grade = marksToGrade(marks, fm);
          }
        }
        marksInputs.forEach((other) => { if (other !== inp) other.value = inp.value; });
        syncRowValues(row, subject);
        saveToStorage();
        updateResults();
      });
    });
    fullSelects.forEach((sel) => {
      sel.value = String(subject.fullMarks);
      sel.addEventListener("change", () => {
        subject.fullMarks = parseNumber(sel.value, 100);
        if (subject.marks !== null && subject.marks !== undefined && subject.marks !== "") {
          const fm = subject.fullMarks;
          if (subject.marks > fm) subject.marks = fm;
          subject.grade = marksToGrade(subject.marks, fm);
        }
        fullSelects.forEach((other) => { other.value = sel.value; });
        syncRowValues(row, subject);
        saveToStorage();
        updateResults();
      });
    });

    setText(".subject-mode", subject.isFourth ? "4th Subject (optional)" : "Main Subject");
    setText(".subject-mode-mobile", subject.isFourth ? "4th Subject (optional)" : "Main Subject");

    syncRowValues(row, subject);
    rowElement.dataset.id = subject.id;
    fragment.appendChild(row);
  });

  container.appendChild(fragment);
  applyEntryMode();
}

function syncRowValues(row, subject) {
  const gpa = effectiveGPA(subject);
  const grade = effectiveGrade(subject);
  const setText = (selector, value) => {
    row.querySelectorAll(selector).forEach((el) => { el.textContent = value; });
  };
  setText(".subject-gpa", gpa !== null && gpa !== undefined ? formatGPA(gpa) : "—");
  setText(".subject-gpa-mobile", gpa !== null && gpa !== undefined ? formatGPA(gpa) : "—");
  setText(".subject-grade-display", grade || "—");
  setText(".subject-marks-display",
    subject.marks !== null && subject.marks !== undefined && subject.marks !== ""
      ? subject.marks + " / " + subject.fullMarks
      : "—");
  const gradeSelects = row.querySelectorAll(".row-grade-select");
  gradeSelects.forEach((sel) => { sel.value = subject.grade || ""; });
}

function applyEntryMode() {
  const calc = document.getElementById("calculator-card");
  if (calc) {
    calc.classList.toggle("mode-marks", entryMode === "marks");
    calc.classList.toggle("mode-grade", entryMode !== "marks");
  }
  const gradeBtn = document.getElementById("mode-grade-btn");
  const marksBtn = document.getElementById("mode-marks-btn");
  if (gradeBtn && marksBtn) {
    const active = "px-4 py-2 rounded-full text-sm font-semibold transition-all bg-gradient-to-r from-blue-500 to-blue-700 text-white shadow-md";
    const idle = "px-4 py-2 rounded-full text-sm font-semibold transition-all bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600";
    gradeBtn.className = entryMode === "grade" ? active : idle;
    marksBtn.className = entryMode === "marks" ? active : idle;
  }
}

function setEntryMode(mode) {
  if (mode !== "grade" && mode !== "marks") return;
  entryMode = mode;
  saveToStorage();
  renderSubjectsList();
  updateResults();
}

let updateResultsTimeout;

function updateResults() {
  clearTimeout(updateResultsTimeout);
  updateResultsTimeout = setTimeout(() => {
    const r = computeHSC();
    const ungraded = countUngraded();

    requestAnimationFrame(() => {
      const gpaEl = document.getElementById("cumulative-gpa");
      const gradeEl = document.getElementById("gpa-grade");
      const mainGpaEl = document.getElementById("main-gpa");
      const totalEl = document.getElementById("total-subjects");
      const bonusEl = document.getElementById("fourth-bonus");
      const fourthNameEl = document.getElementById("fourth-name");
      const statusEl = document.getElementById("result-status");
      const stepsEl = document.getElementById("calc-steps");

      if (gpaEl) gpaEl.textContent = r.hasFailedMain ? "F" : r.finalGPA !== null ? r.finalGPA.toFixed(2) : "—";
      if (gradeEl) {
        gradeEl.textContent =
          "Grade: " + (r.hasFailedMain ? "F" : r.finalGPA !== null ? gpaToGrade(r.finalGPA) : "—");
      }
      if (mainGpaEl) {
        mainGpaEl.textContent =
          r.mainGPA !== null ? r.mainGPA.toFixed(2) + (r.complete ? "" : " (so far)") : "—";
      }
      if (totalEl) totalEl.textContent = "7 (6 main + 1 optional)";
      if (bonusEl) bonusEl.textContent = "+" + r.bonus.toFixed(2);
      if (fourthNameEl) {
        fourthNameEl.textContent = r.fourth
          ? r.fourth.name + " (" + (effectiveGrade(r.fourth) || "—") + ", " + formatGPA(effectiveGPA(r.fourth)) + ")"
          : "No 4th subject selected";
      }
      if (statusEl) {
        if (r.hasFailedMain) {
          statusEl.textContent = "Fail (F) — failed: " + r.failedNames.join(", ");
          statusEl.className = "text-xl font-semibold text-red-600 dark:text-red-400";
        } else if (!r.complete) {
          statusEl.textContent = "Enter grades for all 6 main subjects (" + r.mainCount + "/6 done)";
          statusEl.className = "text-xl font-semibold text-amber-600 dark:text-amber-400";
        } else {
          statusEl.textContent = "Passed — GPA " + r.finalGPA.toFixed(2);
          statusEl.className = "text-xl font-semibold text-green-600 dark:text-green-400";
        }
      }
      if (stepsEl) {
        const mainRows = subjects
          .filter((s) => !s.isFourth)
          .map((s) => {
            const g = effectiveGPA(s);
            return "<li>" + s.name + ": " + (effectiveGrade(s) || "—") + " = " +
              (g !== null && g !== undefined ? formatGPA(g) : "—") + " grade points</li>";
          })
          .join("");
        const fourthLine = r.fourth
          ? "<li>4th subject " + r.fourth.name + ": " + (effectiveGrade(r.fourth) || "—") +
            " (" + formatGPA(effectiveGPA(r.fourth)) + ") → bonus = max(0, " +
            formatGPA(effectiveGPA(r.fourth)) + " − 2.00) = +" + r.bonus.toFixed(2) + "</li>"
          : "<li>No 4th subject — bonus +0.00</li>";
        const totalLine = r.complete
          ? "<li><strong>Total:</strong> " + r.mainSum.toFixed(2) + " + " + r.bonus.toFixed(2) +
            " = " + (r.mainSum + r.bonus).toFixed(2) + " grade points</li>" +
            "<li><strong>GPA:</strong> " + (r.mainSum + r.bonus).toFixed(2) + " ÷ 6 = " +
            (r.finalGPA !== null ? r.finalGPA.toFixed(2) : "—") +
            (r.finalGPA !== null && (r.mainSum + r.bonus) / 6 > 5 ? " (capped at 5.00)" : "") + "</li>"
          : "<li>Enter all 6 main subjects to see the final GPA.</li>";
        stepsEl.innerHTML = "<ul class=\"text-sm space-y-1\">" + mainRows + fourthLine + totalLine + "</ul>";
      }

      const combinedHsc = document.getElementById("combined-hsc");
      if (combinedHsc && r.finalGPA !== null && !r.hasFailedMain && combinedHsc.value === "") {
        combinedHsc.value = r.finalGPA.toFixed(2);
      }
    });
  }, 50);
}

function updateGroupInfo() {
  const preset = GROUP_PRESETS[currentGroup];
  const infoEl = document.getElementById("group-info");
  if (infoEl && preset) {
    infoEl.innerHTML = "<strong>" + preset.name + ":</strong> " + preset.info.replace(/^.*?: /, "");
  }
}

function resetCalculator() {
  subjects.forEach((s) => {
    s.grade = null;
    s.marks = null;
    if (s.isFourth) s.name = GROUP_PRESETS[currentGroup].fourth;
  });
  // Restore default group subject names
  const preset = GROUP_PRESETS[currentGroup];
  subjects[3].name = preset.groupSubjects[0];
  subjects[4].name = preset.groupSubjects[1];
  subjects[5].name = preset.groupSubjects[2];
  saveToStorage();
  renderSubjectsList();
  updateResults();
  showSimpleMessage("Calculator reset", "info");
}

function calculateGPA() {
  updateResults();
  const r = computeHSC();
  const resultsEl = document.getElementById("results-panel");
  if (resultsEl) resultsEl.scrollIntoView({ behavior: "smooth", block: "start" });
  if (r.hasFailedMain) {
    showSimpleMessage("Result: Fail — a main subject is failed", "error");
  } else if (!r.complete) {
    showSimpleMessage("Enter grades for all 6 main subjects first", "warning");
  } else {
    showSimpleMessage("Your HSC GPA is " + r.finalGPA.toFixed(2), "success");
  }
}

// ==============================================
// GROUP SELECTION
// ==============================================

function initializeGroupSelector() {
  const selector = document.getElementById("group-select");
  if (!selector) return;
  selector.addEventListener("change", function () {
    currentGroup = this.value;
    updateGroupInfo();
    loadGroupSlots(true);
  });
}

// ==============================================
// COMBINED SSC + HSC GPA
// ==============================================

function calculateCombined() {
  const ssc = parseNumber(document.getElementById("combined-ssc").value, NaN);
  const hsc = parseNumber(document.getElementById("combined-hsc").value, NaN);
  const resultEl = document.getElementById("combined-result");
  if (isNaN(ssc) || ssc < 0 || ssc > 5) {
    showSimpleMessage("Enter your SSC GPA (0.00 – 5.00)", "error");
    return;
  }
  if (isNaN(hsc) || hsc < 0 || hsc > 5) {
    showSimpleMessage("Enter your HSC GPA (0.00 – 5.00)", "error");
    return;
  }
  const combined = round2(ssc + hsc);
  if (resultEl) {
    resultEl.innerHTML =
      '<div class="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-center">' +
      '<div class="text-sm text-gray-600 dark:text-gray-400">Combined SSC + HSC GPA (out of 10.00)</div>' +
      '<div class="text-3xl font-bold text-blue-600 dark:text-blue-400">' + combined.toFixed(2) + '</div>' +
      '<div class="text-xs text-gray-500 dark:text-gray-400 mt-1">SSC ' + ssc.toFixed(2) + ' + HSC ' + hsc.toFixed(2) + ' = ' + combined.toFixed(2) + '</div>' +
      "</div>";
  }
}

// ==============================================
// CSV IMPORT/EXPORT
// ==============================================

function parseCSV(text) {
  const lines = text.trim().split("\n").filter((line) => line.trim());
  if (lines.length === 0) return [];

  const headers = lines[0].toLowerCase().split(",").map((h) => h.trim());
  const data = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",").map((v) => v.trim());
    if (values.length < 2) continue;

    const row = {};
    headers.forEach((header, index) => {
      row[header] = values[index] || "";
    });

    const name = row.subject || row.name || row.course || "";
    const value = row.grade || row.mark || row.marks || row.gpa || row.percentage || "";
    data.push({ name: name, value: value });
  }

  return data;
}

function matchSlotByName(name) {
  const needle = String(name).toLowerCase().trim();
  if (!needle) return null;
  return (
    subjects.find((s) => {
      const hay = s.name.toLowerCase();
      const base = hay.split(" (")[0].trim();
      return hay === needle || base === needle || hay.includes(needle) || needle.includes(base);
    }) || null
  );
}

function importCSV() {
  const csvText = document.getElementById("csv-input").value.trim();
  if (!csvText) {
    showSimpleMessage("Please paste CSV data first", "warning");
    return;
  }

  let imported = 0;
  let errors = 0;

  parseCSV(csvText).forEach((row) => {
    const slot = matchSlotByName(row.name);
    if (!slot || !row.value) {
      errors++;
      return;
    }
    try {
      const parsed = parseGradeInput(row.value);
      slot.grade = parsed.displayGrade;
      slot.marks = parsed.marks;
      if (parsed.mode === "marks" && parsed.marks !== null) slot.fullMarks = 100;
      imported++;
    } catch (e) {
      errors++;
    }
  });

  document.getElementById("csv-input").value = "";
  saveToStorage();
  renderSubjectsList();
  updateResults();
  showSimpleMessage(
    `Imported ${imported} subjects${errors > 0 ? `, ${errors} errors` : ""}`,
    "success"
  );
}

function exportData() {
  if (countUngraded() === subjects.length) {
    showSimpleMessage("No grades to export", "warning");
    return;
  }

  const r = computeHSC();
  let csvContent = "Subject Name,Marks,Full Marks,Grade,GPA,4th Subject\n";

  subjects.forEach((subject) => {
    const g = effectiveGPA(subject);
    csvContent += `"${subject.name}","${subject.marks !== null && subject.marks !== undefined ? subject.marks : ""}","${subject.fullMarks}","${effectiveGrade(subject) || ""}","${g !== null && g !== undefined ? g : ""}","${subject.isFourth ? "4th" : ""}"\n`;
  });

  csvContent += "\nSUMMARY\n";
  csvContent += `Group,${GROUP_PRESETS[currentGroup].name}\n`;
  csvContent += `HSC GPA,${r.hasFailedMain ? "F" : r.finalGPA !== null ? r.finalGPA.toFixed(2) : "-"}\n`;
  csvContent += `Grade,${r.hasFailedMain ? "F" : r.finalGPA !== null ? gpaToGrade(r.finalGPA) : "-"}\n`;
  csvContent += `Main Subject GPA,${r.mainGPA !== null ? r.mainGPA.toFixed(2) : "-"}\n`;
  csvContent += `4th Subject Bonus,${r.bonus.toFixed(2)}\n`;
  csvContent += `Export Date,${new Date().toLocaleDateString()}\n`;

  const blob = new Blob([csvContent], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hsc-gpa-export-${new Date().toISOString().split("T")[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showSimpleMessage("Exported successfully!", "success");
}

// ==============================================
// TARGET PLANNER (HSC: 6 main subjects, divide by 6)
// ==============================================

function calculateTargetGrades() {
  const targetGPA = parseNumber(document.getElementById("target-gpa").value);
  const remainingSubjects = parseNumber(document.getElementById("remaining-subjects").value);

  if (targetGPA <= 0 || targetGPA > 5) {
    showSimpleMessage("Target GPA must be between 0.01 and 5.00", "error");
    return;
  }

  const r = computeHSC();
  const gradedMain = r.mainCount;
  const remaining = remainingSubjects > 0 ? remainingSubjects : 6 - gradedMain;

  if (remaining <= 0) {
    showSimpleMessage("All 6 main subjects already have grades", "warning");
    return;
  }
  if (gradedMain + remaining > 6) {
    showSimpleMessage("HSC has only 6 main subjects — at most " + (6 - gradedMain) + " remaining", "error");
    return;
  }

  const requiredTotalGradePoints = targetGPA * 6;
  const requiredRemainingGradePoints = requiredTotalGradePoints - r.mainSum - r.bonus;
  const requiredAverageGPA = requiredRemainingGradePoints / remaining;

  const resultDiv = document.getElementById("target-result");

  if (requiredAverageGPA < 0) {
    resultDiv.innerHTML = `<div class="p-3 bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-300 rounded-lg">
            <strong>Good news!</strong> You've already exceeded your target GPA of ${formatGPA(targetGPA)}.
        </div>`;
  } else if (requiredAverageGPA > 5.0) {
    resultDiv.innerHTML = `<div class="p-3 bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-300 rounded-lg">
            <strong>Target not achievable.</strong> You would need an average GPA of ${formatGPA(requiredAverageGPA)}
            in remaining subjects, which exceeds the maximum of 5.00.
        </div>`;
  } else {
    const nearestGrade = gpaToGrade(requiredAverageGPA);
    resultDiv.innerHTML = `<div class="p-3 bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 rounded-lg">
            <strong>Target achievable!</strong><br>
            Required average GPA: <strong>${formatGPA(requiredAverageGPA)}</strong><br>
            Nearest grade: <strong>${nearestGrade}</strong><br>
            <small>You need to maintain approximately <strong>${nearestGrade}</strong> grade in your remaining ${remaining} main subject(s).</small>
        </div>`;
  }
}

// ==============================================
// 4TH SUBJECT BONUS CALCULATOR
// ==============================================

function calculateBonus() {
  const baseGPA = parseNumber(document.getElementById("bonus-base-gpa").value);
  const mainCount = parseNumber(document.getElementById("bonus-main-count").value);
  const fourthGrade = document.getElementById("bonus-fourth-grade").value;

  if (isNaN(baseGPA) || baseGPA < 0 || baseGPA > 5) {
    showSimpleMessage("Enter your GPA without 4th subject (0.00 - 5.00)", "error");
    return;
  }
  if (!mainCount || mainCount < 1) {
    showSimpleMessage("Enter the number of main subjects", "error");
    return;
  }
  if (!fourthGrade) {
    showSimpleMessage("Select your 4th subject grade", "error");
    return;
  }

  const fourthGPA = HSC_GRADE_MAPPING[fourthGrade].gpa;
  const bonus = Math.max(0, fourthGPA - 2);
  const finalGPA = Math.min(5.0, baseGPA + bonus / mainCount);

  const finalEl = document.getElementById("bonus-final-gpa");
  const detailEl = document.getElementById("bonus-detail");
  if (finalEl) finalEl.textContent = finalGPA.toFixed(2);
  if (detailEl) {
    detailEl.textContent =
      "4th subject " + fourthGrade + " (" + formatGPA(fourthGPA) + ") gives +" + bonus.toFixed(2) +
      " bonus points ÷ " + mainCount + " subjects = +" + (bonus / mainCount).toFixed(2) +
      " to your GPA. Final grade: " + gpaToGrade(finalGPA) + ".";
  }
}

// ==============================================
// SCENARIO MANAGEMENT
// ==============================================

function saveScenario() {
  const name = document.getElementById("scenario-name").value.trim();
  if (!name) {
    showSimpleMessage("Please enter a scenario name", "warning");
    return;
  }

  const r = computeHSC();
  scenarios[name] = {
    subjects: JSON.parse(JSON.stringify(subjects)),
    group: currentGroup,
    mode: entryMode,
    gpa: {
      gpa: r.hasFailedMain ? "F" : r.finalGPA,
      totalSubjects: subjects.length,
      bonus: r.bonus,
    },
    savedDate: new Date().toISOString(),
  };

  saveToStorage();
  updateScenarioList();
  document.getElementById("scenario-name").value = "";
  showSimpleMessage(`"${name}" saved!`, "success");
}

function loadSelectedScenario() {
  const select = document.getElementById("scenario-list");
  const scenarioName = select.value;

  if (!scenarioName || !scenarios[scenarioName]) {
    showSimpleMessage("Please select a scenario to load", "warning");
    return;
  }

  const scenario = scenarios[scenarioName];
  subjects = JSON.parse(JSON.stringify(scenario.subjects));
  currentGroup = scenario.group;
  entryMode = scenario.mode || "grade";

  document.getElementById("group-select").value = currentGroup;
  updateGroupInfo();

  saveToStorage();
  renderSubjectsList();
  updateResults();

  showSimpleMessage(`"${scenarioName}" loaded!`, "success");
}

function updateScenarioList() {
  const select = document.getElementById("scenario-list");
  if (!select) return;
  select.innerHTML = '<option value="">Select scenario to load</option>';

  Object.keys(scenarios).forEach((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    select.appendChild(option);
  });
}

// ==============================================
// PRINT & COPY FUNCTIONS
// ==============================================

function printSummary() {
  const r = computeHSC();
  const printContent = `
        <html>
        <head>
            <title>HSC GPA Calculator - Summary</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 20px; }
                table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                th { background-color: #f2f2f2; }
                .summary { background-color: #f9f9f9; padding: 15px; margin: 10px 0; }
            </style>
        </head>
        <body>
            <h1>HSC GPA Calculator - Academic Summary</h1>
            <div class="summary">
                <h2>Results Summary</h2>
                <p><strong>Group:</strong> ${GROUP_PRESETS[currentGroup].name}</p>
                <p><strong>HSC GPA:</strong> ${r.hasFailedMain ? "F" : r.finalGPA !== null ? formatGPA(r.finalGPA) : "-"}</p>
                <p><strong>Grade:</strong> ${r.hasFailedMain ? "F" : r.finalGPA !== null ? gpaToGrade(r.finalGPA) : "-"}</p>
                <p><strong>Main Subject GPA:</strong> ${r.mainGPA !== null ? formatGPA(r.mainGPA) : "-"}</p>
                <p><strong>Total Subjects:</strong> 7 (6 main + 1 optional)</p>
                <p><strong>4th Subject Bonus:</strong> +${r.bonus.toFixed(2)}</p>
                <p><strong>Generated:</strong> ${new Date().toLocaleDateString()}</p>
            </div>
            <h2>Subject Details</h2>
            <table>
                <thead>
                    <tr>
                        <th>Subject Name</th>
                        <th>Marks</th>
                        <th>Grade</th>
                        <th>GPA</th>
                        <th>4th Subject</th>
                    </tr>
                </thead>
                <tbody>
                    ${subjects
                      .map((subject) => {
                        const g = effectiveGPA(subject);
                        return `
                        <tr>
                            <td>${subject.name}</td>
                            <td>${subject.marks !== null && subject.marks !== undefined ? subject.marks + " / " + subject.fullMarks : "-"}</td>
                            <td>${effectiveGrade(subject) || "-"}</td>
                            <td>${g !== null && g !== undefined ? formatGPA(g) : "-"}</td>
                            <td>${subject.isFourth ? "Yes" : "No"}</td>
                        </tr>`;
                      })
                      .join("")}
                </tbody>
            </table>
            <p><em>Generated by HSC GPA Calculator - SP Siam Ahmed</em></p>
        </body>
        </html>
    `;

  const printWindow = window.open("", "_blank");
  printWindow.document.write(printContent);
  printWindow.document.close();
  printWindow.print();
}

function copySummary() {
  const r = computeHSC();
  const summary = `
HSC GPA Calculator - Academic Summary
=====================================

Group: ${GROUP_PRESETS[currentGroup].name}
HSC GPA: ${r.hasFailedMain ? "F" : r.finalGPA !== null ? formatGPA(r.finalGPA) : "-"}
Grade: ${r.hasFailedMain ? "F" : r.finalGPA !== null ? gpaToGrade(r.finalGPA) : "-"}
Main Subject GPA: ${r.mainGPA !== null ? formatGPA(r.mainGPA) : "-"}
Total Subjects: 7 (6 main + 1 optional)
4th Subject Bonus: +${r.bonus.toFixed(2)}

Subject Details:
${subjects
  .map((subject) => {
    const g = effectiveGPA(subject);
    return `${subject.name} | ${subject.marks !== null && subject.marks !== undefined ? subject.marks + "/" + subject.fullMarks + " marks" : "-"} | ${effectiveGrade(subject) || "-"} | ${g !== null && g !== undefined ? formatGPA(g) + " GPA" : "-"}${subject.isFourth ? " | 4th Subject" : ""}`;
  })
  .join("\n")}

Generated: ${new Date().toLocaleDateString()}
Source: HSC GPA Calculator - SP Siam Ahmed
    `.trim();

  navigator.clipboard
    .writeText(summary)
    .then(() => {
      showSimpleMessage("Copied to clipboard!", "success");
    })
    .catch(() => {
      showSimpleMessage("Failed to copy", "error");
    });
}

// ==============================================
// STORAGE FUNCTIONS
// ==============================================

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.subjects, JSON.stringify(subjects));
    localStorage.setItem(STORAGE_KEYS.scenarios, JSON.stringify(scenarios));
    localStorage.setItem(STORAGE_KEYS.group, currentGroup);
    localStorage.setItem(STORAGE_KEYS.mode, entryMode);
  } catch (error) {
    console.error("Failed to save to localStorage:", error);
    showSimpleMessage("Failed to save data", "error");
  }
}

function loadFromStorage() {
  try {
    const savedSubjects = localStorage.getItem(STORAGE_KEYS.subjects);
    if (savedSubjects) {
      subjects = JSON.parse(savedSubjects);
    }

    const savedScenarios = localStorage.getItem(STORAGE_KEYS.scenarios);
    if (savedScenarios) {
      scenarios = JSON.parse(savedScenarios);
    }

    const savedGroup = localStorage.getItem(STORAGE_KEYS.group);
    if (savedGroup && GROUP_PRESETS[savedGroup]) {
      currentGroup = savedGroup;
    }

    const savedMode = localStorage.getItem(STORAGE_KEYS.mode);
    if (savedMode === "grade" || savedMode === "marks") {
      entryMode = savedMode;
    }
  } catch (error) {
    console.error("Failed to load from localStorage:", error);
    subjects = [];
    scenarios = {};
    currentGroup = "science";
    entryMode = "grade";
  }
}

// ==============================================
// THEME MANAGEMENT
// ==============================================

function initializeTheme() {
  localStorage.removeItem(STORAGE_KEYS.theme);
  document.documentElement.classList.remove("dark");
  setTheme("light");

  const toggleButton = document.getElementById("theme-toggle");
  if (toggleButton) {
    toggleButton.addEventListener("click", toggleTheme);
  }
}

function setTheme(theme) {
  const htmlElement = document.documentElement;
  const sunIcon = document.getElementById("sun-icon");
  const moonIcon = document.getElementById("moon-icon");

  if (theme === "dark") {
    htmlElement.classList.add("dark");
    if (sunIcon && moonIcon) {
      sunIcon.style.display = "block";
      moonIcon.style.display = "none";
    }
  } else {
    htmlElement.classList.remove("dark");
    if (sunIcon && moonIcon) {
      sunIcon.style.display = "none";
      moonIcon.style.display = "block";
    }
  }

  localStorage.setItem(STORAGE_KEYS.theme, theme);

  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.content = theme === "dark" ? "#1f2937" : "#2563EB";
  }
}

function toggleTheme() {
  const isDark = document.documentElement.classList.contains("dark");
  const newTheme = isDark ? "light" : "dark";
  setTheme(newTheme);

  const toggleBtn = document.getElementById("theme-toggle");
  if (toggleBtn) {
    toggleBtn.style.transform = "scale(0.9)";
    setTimeout(() => {
      toggleBtn.style.transform = "scale(1)";
    }, 150);
  }
}

// ==============================================
// INITIALIZATION
// ==============================================

const performanceMetrics = {
  startTime: performance.now(),
  domContentLoaded: null,
  scriptsLoaded: null,
  firstInteraction: null,
};

document.addEventListener("DOMContentLoaded", function () {
  performanceMetrics.domContentLoaded = performance.now();

  loadFromStorage();

  try {
    initializeTheme();
    initializeGroupSelector();
  } catch (error) {
    console.error("Initialization error:", error);
    showSimpleMessage("Some features may not work properly", "warning");
  }

  const groupSelect = document.getElementById("group-select");
  if (groupSelect) {
    groupSelect.value = currentGroup;
    updateGroupInfo();
  }

  // First visit: load the Science subject list so the page is ready to use
  if (subjects.length === 0 && !localStorage.getItem("hscgpa_seen")) {
    localStorage.setItem("hscgpa_seen", "1");
    loadGroupSlots(false);
  } else if (subjects.length === 0) {
    loadGroupSlots(false);
  } else {
    // Restore slot kinds (not persisted) from current group structure
    subjects.forEach((s, i) => {
      s.slotKind = i < 3 ? "compulsory" : i < 6 ? "group" : "fourth";
    });
  }

  renderSubjectsList();
  updateResults();
  updateScenarioList();

  const modeGradeBtn = document.getElementById("mode-grade-btn");
  const modeMarksBtn = document.getElementById("mode-marks-btn");
  if (modeGradeBtn) modeGradeBtn.addEventListener("click", () => setEntryMode("grade"));
  if (modeMarksBtn) modeMarksBtn.addEventListener("click", () => setEntryMode("marks"));

  const calcBtn = document.getElementById("calculate-btn");
  if (calcBtn) calcBtn.addEventListener("click", calculateGPA);
  const resetBtn = document.getElementById("reset-btn");
  if (resetBtn) resetBtn.addEventListener("click", resetCalculator);

  const combinedBtn = document.getElementById("combined-btn");
  if (combinedBtn) combinedBtn.addEventListener("click", calculateCombined);

  const advancedToolsSection = document.querySelector(".advanced-tools");
  if (advancedToolsSection) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          initializeAdvancedFeatures();
          observer.unobserve(entry.target);
        }
      });
    });
    observer.observe(advancedToolsSection);
  }

  window.addEventListener("error", function (e) {
    console.error("Global error:", e);
    showSimpleMessage("An unexpected error occurred", "error");
  });

  document.addEventListener(
    "click",
    function trackFirstInteraction() {
      if (!performanceMetrics.firstInteraction) {
        performanceMetrics.firstInteraction = performance.now();
        document.removeEventListener("click", trackFirstInteraction);
      }
    },
    { once: true }
  );

  performanceMetrics.scriptsLoaded = performance.now();
  console.log("HSC GPA Calculator initialized successfully", {
    initTime: performanceMetrics.scriptsLoaded - performanceMetrics.startTime,
  });
});

function initializeAdvancedFeatures() {
  setTimeout(() => {
    const loadingEl = document.getElementById("advanced-tools-loading");
    const contentEl = document.getElementById("advanced-tools-content");

    if (loadingEl && contentEl) {
      loadingEl.style.opacity = "0";
      loadingEl.style.transform = "translateY(-20px)";

      setTimeout(() => {
        loadingEl.style.display = "none";
        contentEl.style.display = "block";
        contentEl.style.opacity = "0";
        contentEl.style.transform = "translateY(20px)";

        setTimeout(() => {
          contentEl.style.transition = "all 0.5s ease";
          contentEl.style.opacity = "1";
          contentEl.style.transform = "translateY(0)";
        }, 50);
      }, 300);
    }
  }, 1500);

  const csvInput = document.getElementById("csv-input");
  if (csvInput) {
    csvInput.addEventListener("paste", function () {
      setTimeout(() => {
        showSimpleMessage("CSV data pasted. Click 'Import' to process.", "info");
      }, 100);
    });
  }

  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      calculateGPA();
    }
  });

  console.log("Advanced features initialized");
}

// ==============================================
// GLOBAL FUNCTIONS (for inline onclick handlers)
// ==============================================

window.importCSV = importCSV;
window.exportData = exportData;
window.calculateTargetGrades = calculateTargetGrades;
window.calculateBonus = calculateBonus;
window.saveScenario = saveScenario;
window.loadSelectedScenario = loadSelectedScenario;
window.printSummary = printSummary;
window.copySummary = copySummary;
window.showSubjectCalculator = showSubjectCalculator;
window.showBonusCalculator = showBonusCalculator;
window.calculateCombined = calculateCombined;
window.setEntryMode = setEntryMode;
window.calculateGPA = calculateGPA;
window.resetCalculator = resetCalculator;

// ==============================================
// CALCULATOR MODE NAVIGATION
// ==============================================

function showSubjectCalculator() {
  const calculatorSection = document.getElementById("calculator");
  if (calculatorSection) {
    calculatorSection.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }
}

function showBonusCalculator() {
  const bonusSection = document.getElementById("bonus-calculator");
  if (bonusSection) {
    bonusSection.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }
}
