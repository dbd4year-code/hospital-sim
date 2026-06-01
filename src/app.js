(() => {
  const STORAGE_KEY = "regional-hospital-sim-mvp-v4";
  const GOAL_MONTH = 60;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const round = (value, digits = 1) => Number(value.toFixed(digits));
  const percent = (value) => `${Math.round(value)}%`;
  const money = (value) => `${round(value, 1)}百万円`;
  const signed = (value, formatter = (v) => round(v, 1)) =>
    `${value >= 0 ? "+" : ""}${formatter(value)}`;

  const departments = [
    {
      id: "outpatient",
      name: "外来",
      short: "外来",
      doctorNeed: 5,
      nurseNeed: 10,
      otherNeed: 4,
      baseRevenue: 27,
      baseVolume: 4100,
      itWeight: 0.9,
      fatigueWeight: 1.0,
    },
    {
      id: "ward",
      name: "入院病棟",
      short: "病棟",
      doctorNeed: 6,
      nurseNeed: 24,
      otherNeed: 5,
      baseRevenue: 54,
      baseVolume: 620,
      itWeight: 0.45,
      fatigueWeight: 1.25,
    },
    {
      id: "emergency",
      name: "救急",
      short: "救急",
      doctorNeed: 5,
      nurseNeed: 10,
      otherNeed: 2,
      baseRevenue: 22,
      baseVolume: 360,
      itWeight: 0.75,
      fatigueWeight: 1.45,
    },
    {
      id: "surgery",
      name: "手術室",
      short: "手術",
      doctorNeed: 6,
      nurseNeed: 7,
      otherNeed: 3,
      baseRevenue: 33,
      baseVolume: 150,
      itWeight: 0.7,
      fatigueWeight: 1.15,
    },
    {
      id: "lab",
      name: "検査部門",
      short: "検査",
      doctorNeed: 1,
      nurseNeed: 3,
      otherNeed: 7,
      baseRevenue: 14,
      baseVolume: 2800,
      itWeight: 0.95,
      fatigueWeight: 0.8,
    },
    {
      id: "rehab",
      name: "リハビリ",
      short: "リハ",
      doctorNeed: 1,
      nurseNeed: 5,
      otherNeed: 4,
      baseRevenue: 10,
      baseVolume: 780,
      itWeight: 0.35,
      fatigueWeight: 0.7,
    },
  ];

  const policies = {
    emergency: [
      {
        id: "restricted",
        label: "救急制限",
        desc: "疲弊を抑えるが地域信頼が下がる",
      },
      { id: "normal", label: "通常受入", desc: "標準的な受入体制" },
      {
        id: "expanded",
        label: "積極受入",
        desc: "信頼と収益は上がるが疲弊する",
      },
    ],
    operation: [
      { id: "austerity", label: "経費抑制", desc: "短期収支を優先" },
      { id: "standard", label: "標準運営", desc: "大きな補正なし" },
      { id: "quality", label: "品質重視", desc: "費用をかけて安全側へ寄せる" },
    ],
  };

  const actionCatalog = [
    {
      id: "hireDoctor",
      name: "医師を1名採用",
      cost: 8,
      tag: "人材",
      desc: "総医師数が増える。配属しないと効果は出ない。",
      apply: (state) => {
        state.staff.doctors += 1;
        state.metrics.trust += 1;
      },
    },
    {
      id: "hireNurse",
      name: "看護師を2名採用",
      cost: 7,
      tag: "人材",
      desc: "総看護師数が増える。病棟と救急の詰まりに効く。",
      apply: (state) => {
        state.staff.nurses += 2;
        state.metrics.fatigue -= 2;
      },
    },
    {
      id: "terminalRefresh",
      name: "電子カルテ端末更新",
      cost: 18,
      tag: "IT",
      desc: "端末老朽化と外来の詰まりを抑える。",
      apply: (state) => {
        state.metrics.terminalAge -= 18;
        state.metrics.itReliability += 9;
      },
    },
    {
      id: "printerReserve",
      name: "プリンター予備機確保",
      cost: 6,
      tag: "IT",
      desc: "会計、紹介状、同意書印刷の停止リスクを下げる。",
      apply: (state) => {
        state.metrics.printerReserve += 18;
      },
    },
    {
      id: "networkRedundancy",
      name: "院内ネットワーク冗長化",
      cost: 16,
      tag: "IT",
      desc: "複数部門に波及する障害を減らす。",
      apply: (state) => {
        state.metrics.network += 12;
        state.metrics.security += 3;
      },
    },
    {
      id: "backupDrill",
      name: "バックアップ・紙運用訓練",
      cost: 9,
      tag: "BCP",
      desc: "サイバー攻撃や電子カルテ停止時の復旧力を上げる。",
      apply: (state) => {
        state.metrics.backup += 12;
        state.metrics.paperDrill += 10;
        state.metrics.fatigue += 1;
      },
    },
    {
      id: "safetyTraining",
      name: "医療安全研修",
      cost: 10,
      tag: "品質",
      desc: "医療品質を上げ、事故リスクを下げる。",
      apply: (state) => {
        state.metrics.training += 12;
        state.metrics.quality += 3;
      },
    },
    {
      id: "equipmentMaintenance",
      name: "設備保守を前倒し",
      cost: 14,
      tag: "設備",
      desc: "医療機器故障と手術・検査の停滞を抑える。",
      apply: (state) => {
        state.metrics.equipment += 11;
        state.metrics.quality += 2;
      },
    },
    {
      id: "communityOutreach",
      name: "地域連携を強化",
      cost: 6,
      tag: "地域",
      desc: "紹介患者と行政評価を少し改善する。",
      apply: (state) => {
        state.metrics.trust += 4;
        state.metrics.demand += 2;
      },
    },
  ];

  const initialState = () => ({
    month: 1,
    cash: 220,
    staff: {
      doctors: 26,
      nurses: 62,
      others: 27,
    },
    allocations: {
      outpatient: { doctors: 5, nurses: 10, others: 4 },
      ward: { doctors: 6, nurses: 24, others: 5 },
      emergency: { doctors: 5, nurses: 10, others: 2 },
      surgery: { doctors: 6, nurses: 7, others: 3 },
      lab: { doctors: 1, nurses: 3, others: 7 },
      rehab: { doctors: 1, nurses: 5, others: 4 },
    },
    metrics: {
      quality: 70,
      fatigue: 36,
      trust: 64,
      wait: 34,
      occupancy: 76,
      itReliability: 74,
      terminalAge: 36,
      printerReserve: 48,
      network: 72,
      backup: 44,
      security: 50,
      paperDrill: 38,
      training: 48,
      equipment: 62,
      demand: 100,
    },
    policies: {
      emergency: "normal",
      operation: "standard",
    },
    selectedActions: [],
    lastReport: null,
    log: [
      {
        month: 0,
        title: "着任",
        desc: "赤字の地方中核病院を5年間存続させる。短期黒字だけを追うと、品質と職員が先に壊れる。",
      },
    ],
    gameOver: null,
    finished: false,
    activeTab: "overview",
  });

  let state = loadState();
  const app = document.querySelector("#app");

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return initialState();
      const parsed = JSON.parse(saved);
      return mergeDefaults(parsed);
    } catch {
      return initialState();
    }
  }

  function mergeDefaults(saved) {
    const fresh = initialState();
    return {
      ...fresh,
      ...saved,
      staff: { ...fresh.staff, ...saved.staff },
      allocations: { ...fresh.allocations, ...saved.allocations },
      metrics: { ...fresh.metrics, ...saved.metrics },
      policies: { ...fresh.policies, ...saved.policies },
      selectedActions: saved.selectedActions || [],
      log: saved.log || fresh.log,
    };
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function staffUsed(role) {
    return departments.reduce(
      (sum, department) => sum + state.allocations[department.id][role],
      0,
    );
  }

  function staffRemaining(role) {
    return state.staff[role] - staffUsed(role);
  }

  function statusClass(value, goodHigh = true) {
    const v = goodHigh ? value : 100 - value;
    if (v >= 70) return "good";
    if (v >= 45) return "warn";
    return "danger";
  }

  function barClass(value, goodHigh = true) {
    const cls = statusClass(value, goodHigh);
    if (cls === "good") return "";
    return cls;
  }

  function monthLabel(month = state.month) {
    const year = Math.floor((month - 1) / 12) + 1;
    const monthInYear = ((month - 1) % 12) + 1;
    return `${year}年目 ${monthInYear}月`;
  }

  function selectedActionCost() {
    return state.selectedActions.reduce((sum, id) => {
      const action = actionCatalog.find((item) => item.id === id);
      return sum + (action ? action.cost : 0);
    }, 0);
  }

  function calculateRisk() {
    const m = state.metrics;
    const staffShortage = departments.reduce((sum, department) => {
      const alloc = state.allocations[department.id];
      const doctorGap = Math.max(0, department.doctorNeed - alloc.doctors);
      const nurseGap = Math.max(0, department.nurseNeed - alloc.nurses);
      return sum + doctorGap * 2.2 + nurseGap * 0.8;
    }, 0);
    const medical =
      16 +
      m.fatigue * 0.34 +
      Math.max(0, 72 - m.quality) * 0.42 +
      Math.max(0, 58 - m.training) * 0.18 +
      staffShortage;
    const it =
      10 +
      m.terminalAge * 0.28 +
      Math.max(0, 70 - m.itReliability) * 0.35 +
      Math.max(0, 65 - m.network) * 0.3 +
      Math.max(0, 55 - m.printerReserve) * 0.22;
    const cyber =
      8 +
      Math.max(0, 68 - m.security) * 0.42 +
      Math.max(0, 62 - m.backup) * 0.3 +
      Math.max(0, 58 - m.paperDrill) * 0.26 +
      Math.max(0, 60 - m.itReliability) * 0.16;
    return {
      medical: clamp(medical, 0, 100),
      it: clamp(it, 0, 100),
      cyber: clamp(cyber, 0, 100),
    };
  }

  function departmentCapacity(department) {
    const alloc = state.allocations[department.id];
    const doctorRatio = alloc.doctors / department.doctorNeed;
    const nurseRatio = alloc.nurses / department.nurseNeed;
    const otherRatio = alloc.others / department.otherNeed;
    return clamp(doctorRatio * 0.42 + nurseRatio * 0.43 + otherRatio * 0.15, 0.28, 1.3);
  }

  function runMonth() {
    if (state.gameOver || state.finished) return;

    const monthBefore = state.month;
    const startingCash = state.cash;
    const actionCost = selectedActionCost();
    const actionNames = [];

    state.selectedActions.forEach((id) => {
      const action = actionCatalog.find((item) => item.id === id);
      if (!action) return;
      action.apply(state);
      actionNames.push(action.name);
    });

    normalizeMetrics();

    const eventEffect = createEmptyEventEffect();
    const events = generateEvents();
    events.forEach((event) => applyEventEffect(eventEffect, event));

    const departmentResults = calculateDepartments(eventEffect);
    const revenue = departmentResults.reduce((sum, item) => sum + item.revenue, 0);
    const salaryCost =
      state.staff.doctors * 1.35 + state.staff.nurses * 0.56 + state.staff.others * 0.38;
    let operatingCost = 74 + salaryCost + maintenanceBurden();
    let policyQualityDelta = 0;
    let policyTrustDelta = 0;
    let policyFatigueDelta = 0;

    if (state.policies.operation === "austerity") {
      operatingCost *= 0.9;
      policyQualityDelta -= 2.5;
      policyTrustDelta -= 1.5;
      policyFatigueDelta += 2.5;
      state.metrics.itReliability -= 1.2;
      state.metrics.equipment -= 1.2;
    }

    if (state.policies.operation === "quality") {
      operatingCost *= 1.08;
      policyQualityDelta += 2.8;
      policyTrustDelta += 1;
      policyFatigueDelta -= 1.5;
    }

    const totalCost = operatingCost + actionCost + eventEffect.extraCost;
    const balance = revenue - totalCost;
    state.cash += balance;

    const loadPressure =
      departmentResults.reduce((sum, item) => sum + item.overload * item.fatigueWeight, 0) /
      departments.length;
    const avgCapacity =
      departmentResults.reduce((sum, item) => sum + item.capacity, 0) / departments.length;

    const waitNext = clamp(
      34 +
        loadPressure * 42 +
        Math.max(0, 72 - state.metrics.itReliability) * 0.28 +
        Math.max(0, 58 - state.metrics.printerReserve) * 0.18 +
        eventEffect.waitDelta,
      5,
      100,
    );

    const fatigueDelta =
      loadPressure * 12 +
      policyFatigueDelta +
      eventEffect.fatigueDelta +
      (state.policies.emergency === "expanded" ? 3.5 : 0) -
      (state.policies.emergency === "restricted" ? 2.5 : 0);

    const qualityDelta =
      (avgCapacity - 1) * 8 +
      (state.metrics.training - 50) * 0.025 +
      (state.metrics.equipment - 58) * 0.035 -
      Math.max(0, state.metrics.fatigue - 68) * 0.06 -
      Math.max(0, waitNext - 65) * 0.04 +
      policyQualityDelta +
      eventEffect.qualityDelta;

    const trustDelta =
      (state.metrics.quality - 66) * 0.025 -
      Math.max(0, waitNext - 55) * 0.08 +
      policyTrustDelta +
      eventEffect.trustDelta +
      (state.policies.emergency === "expanded" ? 2 : 0) -
      (state.policies.emergency === "restricted" ? 2.5 : 0);

    state.metrics.wait = waitNext;
    state.metrics.fatigue += fatigueDelta;
    state.metrics.quality += qualityDelta;
    state.metrics.trust += trustDelta;
    state.metrics.occupancy = clamp(
      departmentResults.find((item) => item.id === "ward").volume / 7.8,
      35,
      105,
    );

    ageInfrastructure();
    normalizeMetrics();

    const risks = calculateRisk();
    maybeApplySecondaryIncidents(risks, events, eventEffect);
    normalizeMetrics();

    state.lastReport = {
      month: monthBefore,
      startingCash,
      endingCash: state.cash,
      revenue,
      cost: totalCost,
      balance,
      actionCost,
      actionNames,
      events,
      departmentResults,
      risks,
    };

    const eventSummary = events.length
      ? events.map((event) => event.title).join("、")
      : "大きな突発事象なし";
    state.log.unshift({
      month: monthBefore,
      title: `${monthLabel(monthBefore)} 月次結果`,
      desc: `収支 ${signed(balance, money)}。${eventSummary}。`,
    });
    state.log = state.log.slice(0, 30);

    state.selectedActions = [];
    state.month += 1;
    evaluateEndState();
    saveState();
    render();
  }

  function maintenanceBurden() {
    const m = state.metrics;
    return (
      16 +
      Math.max(0, 65 - m.equipment) * 0.14 +
      Math.max(0, m.terminalAge - 45) * 0.1 +
      Math.max(0, 65 - m.network) * 0.08
    );
  }

  function createEmptyEventEffect() {
    return {
      extraCost: 0,
      qualityDelta: 0,
      fatigueDelta: 0,
      trustDelta: 0,
      waitDelta: 0,
      departmentMultiplier: {},
    };
  }

  function addDepartmentMultiplier(effect, ids, multiplier) {
    ids.forEach((id) => {
      effect.departmentMultiplier[id] = (effect.departmentMultiplier[id] || 1) * multiplier;
    });
  }

  function applyEventEffect(effect, event) {
    effect.extraCost += event.cost || 0;
    effect.qualityDelta += event.qualityDelta || 0;
    effect.fatigueDelta += event.fatigueDelta || 0;
    effect.trustDelta += event.trustDelta || 0;
    effect.waitDelta += event.waitDelta || 0;
    if (event.metricDelta) {
      Object.entries(event.metricDelta).forEach(([key, value]) => {
        state.metrics[key] += value;
      });
    }
    if (event.departmentMultiplier) {
      Object.entries(event.departmentMultiplier).forEach(([id, multiplier]) => {
        addDepartmentMultiplier(effect, [id], multiplier);
      });
    }
  }

  function generateEvents() {
    const m = state.metrics;
    const risks = calculateRisk();
    const events = [];
    const roll = (probability) => Math.random() < probability;

    if (roll(0.05 + m.terminalAge / 850)) {
      const mitigated = m.itReliability > 78;
      events.push({
        title: "外来の電子カルテ端末が故障",
        desc: mitigated
          ? "予備端末で吸収したが、外来の処理速度は少し落ちた。"
          : "診察室の端末不足で記録とオーダーが詰まった。",
        cost: mitigated ? 1.5 : 4,
        fatigueDelta: mitigated ? 0.6 : 2.2,
        trustDelta: mitigated ? -0.4 : -2.5,
        waitDelta: mitigated ? 3 : 9,
        metricDelta: { itReliability: mitigated ? -0.8 : -2.8 },
        departmentMultiplier: { outpatient: mitigated ? 0.96 : 0.88 },
      });
    }

    if (roll(0.04 + Math.max(0, 65 - m.printerReserve) / 900)) {
      const mitigated = m.printerReserve > 62;
      events.push({
        title: "会計プリンター故障",
        desc: mitigated
          ? "予備機に切り替えた。会計待ちは短時間で収束。"
          : "会計、診断書、紹介状印刷が遅れ、外来窓口に行列ができた。",
        cost: mitigated ? 0.8 : 3,
        fatigueDelta: mitigated ? 0.4 : 1.8,
        trustDelta: mitigated ? -0.3 : -2.2,
        waitDelta: mitigated ? 2 : 8,
        metricDelta: { printerReserve: mitigated ? -3 : -7 },
        departmentMultiplier: { outpatient: mitigated ? 0.98 : 0.92 },
      });
    }

    if (roll(0.035 + Math.max(0, 70 - m.network) / 950)) {
      const severity = m.network > 75 ? 0.45 : 1;
      events.push({
        title: "院内ネットワーク障害",
        desc: "検査結果と電子カルテ連携が不安定になり、複数部門で確認作業が増えた。",
        cost: 5 * severity,
        fatigueDelta: 2.8 * severity,
        trustDelta: -2.6 * severity,
        waitDelta: 9 * severity,
        metricDelta: { network: -4 * severity, itReliability: -3 * severity },
        departmentMultiplier: {
          outpatient: 0.93,
          lab: 0.86,
          surgery: 0.94,
        },
      });
    }

    if (roll(0.035 + Math.max(0, risks.medical - 55) / 1000)) {
      events.push({
        title: "医療安全インシデント",
        desc: "重大事故には至らなかったが、報告書対応と再発防止策で現場負荷が増えた。",
        cost: 3.5,
        qualityDelta: -2.8,
        fatigueDelta: 2.5,
        trustDelta: -3.5,
        waitDelta: 2,
      });
    }

    if (roll(0.04)) {
      if (state.policies.emergency === "expanded") {
        events.push({
          title: "行政から救急受入を評価",
          desc: "補助金と地域評価が少し上がった。ただし現場の疲弊は残る。",
          cost: -5,
          fatigueDelta: 1,
          trustDelta: 2.8,
        });
      } else {
        events.push({
          title: "救急受入強化の要請",
          desc: "近隣病院の受入制限により、行政から対応を求められた。",
          cost: 0,
          fatigueDelta: 0.8,
          trustDelta: state.policies.emergency === "restricted" ? -3.2 : -0.8,
        });
      }
    }

    if (roll(0.025 + Math.max(0, m.fatigue - 72) / 800)) {
      const nurseLoss = m.fatigue > 78 ? 2 : 1;
      events.push({
        title: "看護師の離職",
        desc: "疲弊が蓄積し、病棟と救急の勤務調整がさらに難しくなった。",
        cost: 2,
        fatigueDelta: 2.5,
        trustDelta: -1.4,
        metricDelta: {},
      });
      state.staff.nurses = Math.max(34, state.staff.nurses - nurseLoss);
      rebalanceIfOverAllocated("nurses");
    }

    if (
      state.month > 12 &&
      roll(
        0.006 +
          Math.max(0, 58 - m.security) / 2600 +
          Math.max(0, 54 - m.backup) / 3500 +
          Math.max(0, 56 - m.paperDrill) / 4200,
      )
    ) {
      const readiness = (m.security + m.backup + m.paperDrill) / 3;
      const severity = readiness >= 70 ? 0.45 : readiness >= 52 ? 0.68 : 1;
      events.push({
        title: "ランサムウェア攻撃による診療制限",
        desc:
          "電子カルテと部門システムの一部を停止し、紙運用へ切り替えた。攻撃手法ではなく、復旧と説明責任が経営課題になる。",
        major: true,
        cost: 24 * severity,
        qualityDelta: -6 * severity,
        fatigueDelta: 9 * severity,
        trustDelta: -11 * severity,
        waitDelta: 18 * severity,
        metricDelta: {
          itReliability: -10 * severity,
          security: -6 * severity,
        },
        departmentMultiplier: {
          outpatient: 1 - 0.28 * severity,
          ward: 1 - 0.12 * severity,
          emergency: 1 - 0.2 * severity,
          surgery: 1 - 0.18 * severity,
          lab: 1 - 0.3 * severity,
          rehab: 1 - 0.08 * severity,
        },
      });
    }

    return events
      .sort((a, b) => Number(Boolean(b.major)) - Number(Boolean(a.major)))
      .slice(0, 2);
  }

  function calculateDepartments(eventEffect) {
    const m = state.metrics;
    const demandFactor = clamp(
      1 + (m.trust - 60) * 0.004 + (m.quality - 65) * 0.0025 + (m.demand - 100) * 0.006,
      0.72,
      1.24,
    );
    const itBase = clamp(
      0.72 +
        m.itReliability * 0.0022 +
        m.network * 0.0013 -
        Math.max(0, m.terminalAge - 55) * 0.002,
      0.62,
      1.04,
    );
    const equipmentBase = clamp(0.84 + m.equipment * 0.003, 0.74, 1.1);

    return departments.map((department) => {
      let emergencyFactor = 1;
      if (department.id === "emergency") {
        if (state.policies.emergency === "restricted") emergencyFactor = 0.76;
        if (state.policies.emergency === "expanded") emergencyFactor = 1.18;
      }

      const capacity = departmentCapacity(department);
      const itFactor = clamp(1 - (1 - itBase) * department.itWeight, 0.56, 1.06);
      const multiplier = eventEffect.departmentMultiplier[department.id] || 1;
      const effectiveCapacity = clamp(capacity * itFactor * equipmentBase * multiplier, 0.2, 1.36);
      const outputFactor = clamp(demandFactor * emergencyFactor * effectiveCapacity, 0.18, 1.55);
      const revenue = department.baseRevenue * outputFactor;
      const volume = department.baseVolume * outputFactor;
      const overload = Math.max(0, demandFactor * emergencyFactor - effectiveCapacity);
      return {
        id: department.id,
        name: department.name,
        revenue,
        volume,
        capacity: effectiveCapacity,
        overload,
        fatigueWeight: department.fatigueWeight,
      };
    });
  }

  function maybeApplySecondaryIncidents(risks, events) {
    if (events.some((event) => event.title.includes("ランサムウェア"))) return;
    if (risks.medical > 72 && Math.random() < (risks.medical - 65) / 160) {
      state.metrics.quality -= 4;
      state.metrics.trust -= 5;
      state.metrics.fatigue += 3;
      events.push({
        title: "医療事故リスクが顕在化",
        desc: "過密運用と疲労の影響で、追加の安全対策が必要になった。",
        major: true,
      });
    }
  }

  function ageInfrastructure() {
    const m = state.metrics;
    m.terminalAge += 1.1;
    m.itReliability -= 0.55;
    m.network -= 0.35;
    m.printerReserve -= 0.65;
    m.security -= 0.35;
    m.backup -= 0.25;
    m.paperDrill -= 0.18;
    m.equipment -= 0.55;
    m.training -= 0.28;
    m.demand += 0.15;
  }

  function normalizeMetrics() {
    const ranges = {
      quality: [0, 100],
      fatigue: [0, 100],
      trust: [0, 100],
      wait: [0, 100],
      occupancy: [0, 120],
      itReliability: [0, 100],
      terminalAge: [0, 100],
      printerReserve: [0, 100],
      network: [0, 100],
      backup: [0, 100],
      security: [0, 100],
      paperDrill: [0, 100],
      training: [0, 100],
      equipment: [0, 100],
      demand: [70, 130],
    };
    Object.entries(ranges).forEach(([key, [min, max]]) => {
      state.metrics[key] = clamp(state.metrics[key], min, max);
    });
  }

  function rebalanceIfOverAllocated(role) {
    let excess = staffUsed(role) - state.staff[role];
    if (excess <= 0) return;
    const order = [...departments].reverse();
    for (const department of order) {
      if (excess <= 0) break;
      const alloc = state.allocations[department.id];
      const reducible = Math.min(excess, alloc[role]);
      alloc[role] -= reducible;
      excess -= reducible;
    }
  }

  function evaluateEndState() {
    if (state.cash < -40) {
      state.gameOver = "資金ショート。支払い不能となり、再建計画の主導権を失った。";
    } else if (state.metrics.quality < 24) {
      state.gameOver = "医療品質が崩壊。安全な診療体制を維持できなくなった。";
    } else if (state.metrics.trust < 18) {
      state.gameOver = "地域信頼が崩壊。行政と住民から中核病院として見なされなくなった。";
    } else if (state.staff.doctors < 12 || state.staff.nurses < 34) {
      state.gameOver = "職員体制が崩壊。必要な診療機能を維持できなくなった。";
    } else if (state.month > GOAL_MONTH) {
      state.finished = true;
    }
  }

  function setAllocation(departmentId, role, delta) {
    if (state.gameOver || state.finished) return;
    const alloc = state.allocations[departmentId];
    if (!alloc) return;
    if (delta > 0 && staffRemaining(role) <= 0) return;
    alloc[role] = Math.max(0, alloc[role] + delta);
    saveState();
    render();
  }

  function setPolicy(group, id) {
    if (state.gameOver || state.finished) return;
    state.policies[group] = id;
    saveState();
    render();
  }

  function toggleAction(id) {
    if (state.gameOver || state.finished) return;
    if (state.selectedActions.includes(id)) {
      state.selectedActions = state.selectedActions.filter((item) => item !== id);
    } else {
      state.selectedActions.push(id);
    }
    saveState();
    render();
  }

  function resetGame() {
    const ok = window.confirm("現在のセーブを破棄して最初から始めますか？");
    if (!ok) return;
    state = initialState();
    saveState();
    render();
  }

  function render() {
    normalizeMetrics();
    app.innerHTML = `
      <div class="app-shell">
        ${renderTopbar()}
        <main class="main">
          ${renderEndNotice()}
          ${renderMissionBoard()}
          ${renderTabs()}
          ${renderActiveView()}
        </main>
      </div>
    `;
  }

  function renderTopbar() {
    const report = state.lastReport;
    const balance = report ? report.balance : 0;
    return `
      <header class="topbar">
        <div class="brand-block">
          <div class="hospital-mark" aria-hidden="true">
            <span class="mark-cross"></span>
          </div>
          <div>
            <p class="eyebrow">REGIONAL HOSPITAL COMMAND</p>
            <h1>地方総合病院経営シミュレーター</h1>
          </div>
        </div>
        <div class="hud">
          ${renderHudItem("年月", monthLabel())}
          ${renderHudItem("資金", money(state.cash), state.cash < 40 ? "bad" : "")}
          ${renderHudItem("前月", report ? signed(balance, money) : "未処理", report && balance < 0 ? "bad" : "good")}
        </div>
        <div class="top-actions">
          <button class="btn ghost" data-command="reset">リセット</button>
          <button class="btn primary turn-button" data-command="next" ${state.gameOver || state.finished ? "disabled" : ""}>
            月次決算
          </button>
        </div>
      </header>
    `;
  }

  function renderHudItem(label, value, cls = "") {
    return `
      <div class="hud-item">
        <span>${label}</span>
        <strong class="${cls}">${value}</strong>
      </div>
    `;
  }

  function renderEndNotice() {
    if (state.gameOver) {
      return `
        <section class="notice game-over">
          <h2>ゲームオーバー</h2>
          <p>${state.gameOver}</p>
        </section>
      `;
    }
    if (state.finished) {
      return `
        <section class="notice finish">
          <h2>5年間存続</h2>
          <p>最終評価: 資金 ${money(state.cash)} / 医療品質 ${percent(state.metrics.quality)} / 地域信頼 ${percent(state.metrics.trust)}</p>
        </section>
      `;
    }
    return "";
  }

  function renderMissionBoard() {
    const progress = clamp(((state.month - 1) / GOAL_MONTH) * 100, 0, 100);
    const actionCost = selectedActionCost();
    return `
      <section class="mission-board">
        <article class="mission-card primary-mission">
          <span class="mission-label">MAIN MISSION</span>
          <h2>赤字の中核病院を5年間守り抜け</h2>
          <div class="mission-progress">
            <span>${state.month - 1}/${GOAL_MONTH}か月</span>
            <div class="bar"><div class="bar-fill" style="--value: ${progress}%"></div></div>
          </div>
        </article>
        <article class="mission-card">
          <span class="mission-label">THIS MONTH</span>
          <strong>${state.selectedActions.length}件の決裁</strong>
          <span class="mission-sub">予定支出 ${money(actionCost)}</span>
        </article>
        <article class="mission-card advisor-card">
          <span class="mission-label">院長メモ</span>
          <p>${advisorMessage()}</p>
        </article>
      </section>
    `;
  }

  function advisorMessage() {
    const m = state.metrics;
    const risks = calculateRisk();
    if (state.cash < 70) return "資金が薄い。投資より赤字圧縮を優先しないと詰む。";
    if (m.fatigue > 70) return "現場が限界に近い。救急拡大や経費削減は離職を招く。";
    if (risks.cyber > 55) return "サイバーリスクが高い。バックアップと紙運用を放置すると大事故になる。";
    if (risks.it > 55) return "IT障害の芽がある。端末、プリンター、ネットワークのどれかを補強したい。";
    if (m.quality < 55) return "医療品質が落ちている。短期黒字より安全対策が先。";
    return "今月は大きな崩れはない。将来の故障と疲労を先回りして潰す月。";
  }

  function renderTabs() {
    const tabs = [
      ["overview", "院長室"],
      ["departments", "人員配置"],
      ["it", "IT防衛"],
      ["report", "記録室"],
    ];
    return `
      <nav class="tabs" aria-label="表示切替">
        ${tabs
          .map(
            ([id, label]) => `
              <button class="tab ${state.activeTab === id ? "active" : ""}" data-tab="${id}">
                ${label}
              </button>
            `,
          )
          .join("")}
      </nav>
    `;
  }

  function renderActiveView() {
    if (state.activeTab === "departments") return renderDepartmentsView();
    if (state.activeTab === "it") return renderItView();
    if (state.activeTab === "report") return renderReportView();
    return renderOverviewView();
  }

  function renderOverviewView() {
    return `
      <section class="command-grid">
        <div class="play-area">
          ${renderHospitalScene()}
          ${renderMetricsPanel()}
        </div>
        <aside class="command-panel">
          ${renderPolicyPanel()}
          ${renderActionsPanel()}
          ${renderLastReportPanel()}
        </aside>
      </section>
    `;
  }

  function renderHospitalScene() {
    return `
      <section class="scene-panel">
        <div class="scene-header">
          <div>
            <span class="mission-label">HOSPITAL MAP</span>
            <h2>むらかみ総合病院</h2>
          </div>
          <button class="btn compact" data-tab="departments">人員配置へ</button>
        </div>
        <div class="hospital-scene" aria-label="病院外観">
          ${renderHospitalSvg()}
          <div class="department-map">
            ${departments.map((department) => renderDepartmentTile(department)).join("")}
          </div>
        </div>
      </section>
    `;
  }

  function renderHospitalSvg() {
    const fatigue = state.metrics.fatigue > 70 ? "danger" : state.metrics.fatigue > 55 ? "warn" : "";
    const it = state.metrics.itReliability < 55 ? "danger" : state.metrics.itReliability < 68 ? "warn" : "";
    return `
      <svg class="hospital-art" viewBox="0 0 760 260" role="img" aria-label="地方病院の外観">
        <defs>
          <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stop-color="#dff3f1" />
            <stop offset="100%" stop-color="#f6fbf7" />
          </linearGradient>
        </defs>
        <rect width="760" height="260" rx="18" fill="url(#sky)" />
        <path d="M0 218 C160 190 265 232 410 205 C525 183 630 196 760 174 L760 260 L0 260 Z" fill="#c9ddd0" />
        <rect x="92" y="82" width="178" height="122" rx="8" fill="#f8fbfb" stroke="#7aa092" />
        <rect x="270" y="48" width="220" height="156" rx="8" fill="#ffffff" stroke="#6c9788" />
        <rect x="490" y="102" width="160" height="102" rx="8" fill="#f3f8f8" stroke="#7aa092" />
        <rect x="344" y="72" width="72" height="58" rx="6" fill="#d9414b" />
        <rect x="371" y="82" width="18" height="38" rx="2" fill="#ffffff" />
        <rect x="357" y="92" width="46" height="18" rx="2" fill="#ffffff" />
        ${renderWindowGrid(116, 108, 4, 3)}
        ${renderWindowGrid(302, 144, 5, 2)}
        ${renderWindowGrid(518, 126, 3, 2)}
        <rect x="350" y="154" width="60" height="50" rx="4" fill="#2f5d52" />
        <rect x="365" y="170" width="30" height="34" fill="#e7f1ed" opacity="0.6" />
        <path class="${fatigue}" d="M126 76 h74 q10 0 10 -10 v-10 h32 v10 q0 10 10 10 h74" fill="none" stroke="#c44b52" stroke-width="8" stroke-linecap="round" opacity=".72" />
        <path class="${it}" d="M510 84 C550 48 610 48 650 84" fill="none" stroke="#c07b1c" stroke-width="7" stroke-linecap="round" opacity=".72" />
        <rect x="84" y="198" width="590" height="16" rx="8" fill="#759c8d" opacity=".28" />
      </svg>
    `;
  }

  function renderWindowGrid(x, y, cols, rows) {
    let windows = "";
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        windows += `<rect x="${x + col * 34}" y="${y + row * 28}" width="18" height="15" rx="3" fill="#b9d6d3" />`;
      }
    }
    return windows;
  }

  function renderDepartmentTile(department) {
    const capacity = departmentCapacity(department) * 100;
    return `
      <button class="dept-tile ${barClass(capacity)}" data-tab="departments">
        <span>${department.short}</span>
        <strong>${percent(capacity)}</strong>
      </button>
    `;
  }

  function renderMetricsPanel() {
    const m = state.metrics;
    const rows = [
      ["医療品質", m.quality, true],
      ["職員疲労", m.fatigue, false],
      ["地域信頼", m.trust, true],
      ["外来待ち", m.wait, false],
      ["病床稼働", m.occupancy, true],
      ["電子カルテ", m.itReliability, true],
    ];
    return `
      <section class="panel">
        <div class="panel-title">
          <h2>病院コンディション</h2>
        </div>
        <div class="condition-grid">
          ${rows.map(([label, value, goodHigh]) => renderMetricTile(label, value, goodHigh)).join("")}
        </div>
      </section>
    `;
  }

  function renderMetricTile(label, value, goodHigh) {
    return `
      <article class="metric-card">
        <div class="metric-head">
          <span class="label">${label}</span>
          <span class="metric-number ${statusClass(value, goodHigh)}">${percent(value)}</span>
        </div>
        <div class="bar">
          <div class="bar-fill ${barClass(value, goodHigh)}" style="--value: ${clamp(value, 0, 100)}%"></div>
        </div>
      </article>
    `;
  }

  function renderPolicyPanel() {
    return `
      <section class="panel command-box">
        <div class="panel-title">
          <h2>今月の方針</h2>
        </div>
        <div class="policy-stack">
          <div>
            <span class="label">救急</span>
            <div class="segmented">
              ${policies.emergency
                .map(
                  (policy) => `
                    <button class="btn ${state.policies.emergency === policy.id ? "active" : ""}" data-policy-group="emergency" data-policy="${policy.id}" title="${policy.desc}">
                      ${policy.label}
                    </button>
                  `,
                )
                .join("")}
            </div>
          </div>
          <div>
            <span class="label">経営</span>
            <div class="segmented">
              ${policies.operation
                .map(
                  (policy) => `
                    <button class="btn ${state.policies.operation === policy.id ? "active" : ""}" data-policy-group="operation" data-policy="${policy.id}" title="${policy.desc}">
                      ${policy.label}
                    </button>
                  `,
                )
                .join("")}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function renderActionsPanel() {
    return `
      <section class="panel command-box">
        <div class="panel-title">
          <h2>決裁カード</h2>
          <span class="cost-badge">${money(selectedActionCost())}</span>
        </div>
        <div class="action-deck">
          ${actionCatalog.map((action) => renderActionCard(action)).join("")}
        </div>
      </section>
    `;
  }

  function renderActionCard(action) {
    const selected = state.selectedActions.includes(action.id);
    return `
      <button class="action-card ${selected ? "selected" : ""}" data-action-toggle="${action.id}">
        <span class="card-tag">${action.tag}</span>
        <span class="action-title">${action.name}</span>
        <span class="action-desc">${action.desc}</span>
        <strong>${money(action.cost)}</strong>
      </button>
    `;
  }

  function renderLastReportPanel() {
    const report = state.lastReport;
    if (!report) {
      return `
        <section class="panel result-panel">
          <div class="panel-title"><h2>前月レポート</h2></div>
          <div class="empty">まだ決算前です。方針と決裁カードを選び、月次決算で1か月進めます。</div>
        </section>
      `;
    }
    return `
      <section class="panel result-panel">
        <div class="panel-title">
          <h2>${monthLabel(report.month)} 決算</h2>
          <span class="hint">${report.events.length ? `${report.events.length}件のイベント` : "平常運転"}</span>
        </div>
        <div class="report-grid">
          <div class="report-box"><span>収益</span><strong>${money(report.revenue)}</strong></div>
          <div class="report-box"><span>費用</span><strong>${money(report.cost)}</strong></div>
          <div class="report-box wide"><span>収支</span><strong class="${report.balance >= 0 ? "good" : "bad"}">${signed(report.balance, money)}</strong></div>
        </div>
        <div class="event-list">
          ${
            report.events.length
              ? report.events.map(renderEvent).join("")
              : '<div class="empty">大きなイベントはありませんでした。</div>'
          }
        </div>
      </section>
    `;
  }

  function renderRiskPanel() {
    const risks = calculateRisk();
    return `
      <section class="panel">
        <div class="panel-title"><h2>危機ゲージ</h2></div>
        <div class="risk-stack">
          ${renderMetricTile("医療事故", risks.medical, false)}
          ${renderMetricTile("IT障害", risks.it, false)}
          ${renderMetricTile("サイバー", risks.cyber, false)}
        </div>
      </section>
    `;
  }

  function renderDepartmentsView() {
    return `
      <section class="management-grid">
        <div class="panel">
          <div class="panel-title">
            <h2>人員配置ボード</h2>
          </div>
          ${renderStaffPool()}
          <div class="department-list">
            ${departments.map((department) => renderDepartmentRow(department)).join("")}
          </div>
        </div>
        <aside>
          ${renderRiskPanel()}
          ${renderLastReportPanel()}
        </aside>
      </section>
    `;
  }

  function renderStaffPool() {
    const rows = [
      ["doctors", "医師"],
      ["nurses", "看護師"],
      ["others", "技術・事務"],
    ];
    return `
      <div class="staff-pool">
        ${rows
          .map(
            ([role, label]) => `
              <div>
                <span>${label}</span>
                <strong>${staffUsed(role)}/${state.staff[role]}</strong>
                <small>残り ${staffRemaining(role)}</small>
              </div>
            `,
          )
          .join("")}
      </div>
    `;
  }

  function renderDepartmentRow(department) {
    const alloc = state.allocations[department.id];
    const capacity = departmentCapacity(department) * 100;
    return `
      <article class="department-row ${barClass(capacity)}">
        <div class="dept-heading">
          <div>
            <div class="dept-name">${department.name}</div>
            <div class="dept-sub">必要 ${department.doctorNeed}/${department.nurseNeed}/${department.otherNeed}</div>
          </div>
          <strong>${percent(capacity)}</strong>
        </div>
        <div class="dept-controls">
          ${renderStepper(department.id, "doctors", alloc.doctors)}
          ${renderStepper(department.id, "nurses", alloc.nurses)}
          ${renderStepper(department.id, "others", alloc.others)}
        </div>
        <div class="bar"><div class="bar-fill ${barClass(capacity)}" style="--value: ${clamp(capacity, 0, 100)}%"></div></div>
      </article>
    `;
  }

  function renderStepper(departmentId, role, value) {
    return `
      <div class="role-stepper">
        <span class="label">${roleLabel(role)}</span>
        <div class="stepper">
          <button class="icon-btn" data-alloc-dept="${departmentId}" data-alloc-role="${role}" data-alloc-delta="-1" title="${roleLabel(role)}を減らす">−</button>
          <div class="step-value">${value}</div>
          <button class="icon-btn" data-alloc-dept="${departmentId}" data-alloc-role="${role}" data-alloc-delta="1" title="${roleLabel(role)}を増やす">＋</button>
        </div>
      </div>
    `;
  }

  function renderItView() {
    const m = state.metrics;
    const rows = [
      ["電子カルテ稼働", m.itReliability, true],
      ["端末老朽化", m.terminalAge, false],
      ["プリンター予備", m.printerReserve, true],
      ["ネットワーク", m.network, true],
      ["バックアップ", m.backup, true],
      ["紙運用訓練", m.paperDrill, true],
      ["セキュリティ", m.security, true],
      ["設備状態", m.equipment, true],
    ];
    return `
      <section class="management-grid">
        <div class="panel">
          <div class="panel-title">
            <h2>IT防衛室</h2>
            <button class="btn compact" data-tab="overview">院長室へ</button>
          </div>
          ${renderItDefenseMap()}
          <div class="condition-grid">
            ${rows.map(([label, value, goodHigh]) => renderMetricTile(label, value, goodHigh)).join("")}
          </div>
        </div>
        <aside>
          ${renderRiskPanel()}
          ${renderActionsPanel()}
        </aside>
      </section>
    `;
  }

  function renderItDefenseMap() {
    const risks = calculateRisk();
    return `
      <div class="defense-map">
        <div class="server-rack ${barClass(state.metrics.itReliability)}">
          <span>電子カルテ</span>
          <strong>${percent(state.metrics.itReliability)}</strong>
        </div>
        <div class="server-rack ${barClass(state.metrics.network)}">
          <span>院内LAN</span>
          <strong>${percent(state.metrics.network)}</strong>
        </div>
        <div class="server-rack ${barClass(100 - risks.cyber)}">
          <span>防御態勢</span>
          <strong>${percent(100 - risks.cyber)}</strong>
        </div>
      </div>
    `;
  }

  function renderReportView() {
    return `
      <section class="management-grid">
        <div>
          ${renderLastReportPanel()}
        </div>
        <aside class="panel">
          <div class="panel-title">
            <h2>病院記録</h2>
            <span class="hint">直近30件</span>
          </div>
          <div class="log-list">
            ${state.log
              .map(
                (item) => `
                  <article class="log-item">
                    <div class="log-title">${item.month ? monthLabel(item.month) : ""} ${item.title}</div>
                    <div class="log-desc">${item.desc}</div>
                  </article>
                `,
              )
              .join("")}
          </div>
        </aside>
      </section>
    `;
  }

  function renderEvent(event) {
    return `
      <article class="event-item ${event.major ? "major" : ""}">
        <div class="event-title">${event.major ? "重大: " : ""}${event.title}</div>
        <div class="event-desc">${event.desc}</div>
      </article>
    `;
  }

  function roleLabel(role) {
    return {
      doctors: "医師",
      nurses: "看護師",
      others: "技術・事務",
    }[role];
  }

  app.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;

    if (target.dataset.command === "next") {
      runMonth();
      return;
    }

    if (target.dataset.command === "reset") {
      resetGame();
      return;
    }

    if (target.dataset.tab) {
      state.activeTab = target.dataset.tab;
      saveState();
      render();
      return;
    }

    if (target.dataset.policy) {
      setPolicy(target.dataset.policyGroup, target.dataset.policy);
      return;
    }

    if (target.dataset.actionToggle) {
      toggleAction(target.dataset.actionToggle);
      return;
    }

    if (target.dataset.allocDept) {
      setAllocation(
        target.dataset.allocDept,
        target.dataset.allocRole,
        Number(target.dataset.allocDelta),
      );
    }
  });

  render();
})();
