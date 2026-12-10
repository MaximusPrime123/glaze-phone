/*
 * The glaze chemistry, ported from the desktop app (core/chemistry/umf.py and
 * core/chemistry/coe.py). Kept in one plain script so the page works from a
 * phone, from a file, and with no build step.
 *
 * What it does, in the same order as the desktop code:
 *   1. add up each material's oxides, weighted by its share of the recipe;
 *   2. renormalise to as-fired oxide percentages (LOI is already out of the
 *      analyses, as in the seed data);
 *   3. convert to moles and normalise so the flux oxides total 1.0 (the unity
 *      molecular formula);
 *   4. read Si:Al from that, and estimate COE with the English & Turner
 *      weight-fraction factors.
 *
 * The COE is an ESTIMATE. It cannot know crystal content, phase separation or
 * firing schedule, so treat it as a hint, not proof.
 */
(function (global) {
  "use strict";

  var MOLECULAR_WEIGHTS = {
    SiO2: 60.084, Al2O3: 101.961, B2O3: 69.620, Li2O: 29.881, Na2O: 61.979,
    K2O: 94.196, CaO: 56.077, MgO: 40.304, SrO: 103.619, BaO: 153.326,
    ZnO: 81.379, PbO: 223.199, TiO2: 79.866, ZrO2: 123.218, ZrSiO4: 183.303,
    Fe2O3: 159.688, FeO: 71.844, Cr2O3: 151.990, CuO: 79.545, CoO: 74.933,
    Co3O4: 240.797, MnO2: 86.937, MnO: 70.937, NiO: 74.693, SnO2: 150.709,
    P2O5: 141.944, V2O5: 181.880, Sb2O3: 291.518, CdO: 128.410
  };

  var FLUX_OXIDES = ["Li2O", "Na2O", "K2O", "CaO", "MgO", "SrO", "BaO", "ZnO", "PbO"];
  var R2O3_OXIDES = ["Al2O3", "B2O3"];
  var RO2_OXIDES = ["SiO2", "TiO2", "ZrO2"];
  var MINOR_OXIDES = [
    "Fe2O3", "FeO", "Cr2O3", "CuO", "CoO", "Co3O4", "MnO2", "MnO",
    "NiO", "SnO2", "P2O5", "V2O5", "Sb2O3", "CdO"
  ];

  // A sheet that writes a compound where an oxide belongs (Zircopax as
  // ZrSiO4) is split into its real oxides, so its silica still counts.
  var COMPOUND_OXIDE_COMPONENTS = {
    ZrSiO4: {
      ZrO2: MOLECULAR_WEIGHTS.ZrO2 / (MOLECULAR_WEIGHTS.ZrO2 + MOLECULAR_WEIGHTS.SiO2),
      SiO2: MOLECULAR_WEIGHTS.SiO2 / (MOLECULAR_WEIGHTS.ZrO2 + MOLECULAR_WEIGHTS.SiO2)
    }
  };

  var COE_HIGH_CONFIDENCE = {
    SiO2: 0.50, Al2O3: 1.40, Na2O: 41.60, K2O: 39.00, MgO: 4.50,
    CaO: 16.30, BaO: 14.00, ZnO: 7.00, PbO: 10.60
  };
  var COE_B2O3 = -2.0;
  var COE_SUPPLEMENTARY = { Li2O: 29.0, SrO: 15.0, TiO2: 0.0, ZrO2: 0.0 };

  function oxideRole(oxide) {
    if (FLUX_OXIDES.indexOf(oxide) >= 0) return "flux";
    if (R2O3_OXIDES.indexOf(oxide) >= 0) return "r2o3";
    if (RO2_OXIDES.indexOf(oxide) >= 0) return "ro2";
    return "minor";
  }

  function umfOf(result, oxide) {
    return result.flux[oxide] || result.r2o3[oxide] || result.ro2[oxide] || result.minor[oxide] || 0;
  }

  /* items: [{ material: { oxide_analysis: {...} }, amount: number }, ...] */
  function computeUmf(items) {
    var result = {
      flux: {}, r2o3: {}, ro2: {}, minor: {},
      firedOxideWtPct: {}, siAl: null, warnings: []
    };

    var totalAmount = 0;
    items.forEach(function (item) { totalAmount += Number(item.amount) || 0; });
    if (totalAmount <= 0) {
      result.warnings.push("The recipe has no weight, so there is nothing to calculate.");
      return result;
    }

    var raw = {};
    var unrecognised = {};
    items.forEach(function (item) {
      var share = (Number(item.amount) || 0) / totalAmount;
      var analysis = (item.material && item.material.oxide_analysis) || {};
      Object.keys(analysis).forEach(function (oxide) {
        var part = share * analysis[oxide];
        var components = COMPOUND_OXIDE_COMPONENTS[oxide];
        if (components) {
          Object.keys(components).forEach(function (name) {
            raw[name] = (raw[name] || 0) + part * components[name];
          });
          return;
        }
        raw[oxide] = (raw[oxide] || 0) + part;
        if (oxideRole(oxide) === "minor" && MINOR_OXIDES.indexOf(oxide) < 0) {
          unrecognised[oxide] = true;
        }
      });
    });

    // An oxide with no molecular weight cannot enter the formula. Leave it
    // out and say so, rather than show a number built on nothing.
    var unknown = Object.keys(unrecognised).filter(function (oxide) {
      return MOLECULAR_WEIGHTS[oxide] === undefined;
    });
    unknown.forEach(function (oxide) { delete raw[oxide]; });
    if (unknown.length) {
      result.warnings.push(
        "These oxides have no molecular weight here, so they are left out: " +
        unknown.sort().join(", ") + "."
      );
    }

    var firedTotal = 0;
    Object.keys(raw).forEach(function (oxide) { firedTotal += raw[oxide]; });
    if (firedTotal <= 0) {
      result.warnings.push("The materials have no oxide data, so the formula cannot be made.");
      return result;
    }
    Object.keys(raw).forEach(function (oxide) {
      result.firedOxideWtPct[oxide] = (raw[oxide] / firedTotal) * 100;
    });

    var moles = {};
    Object.keys(raw).forEach(function (oxide) {
      moles[oxide] = raw[oxide] / MOLECULAR_WEIGHTS[oxide];
    });

    var fluxMoles = 0;
    Object.keys(moles).forEach(function (oxide) {
      if (oxideRole(oxide) === "flux") fluxMoles += moles[oxide];
    });
    if (fluxMoles <= 0) {
      result.warnings.push("There is no flux oxide here, so the formula cannot be unity normalised.");
      return result;
    }

    Object.keys(moles).forEach(function (oxide) {
      var value = moles[oxide] / fluxMoles;
      result[oxideRole(oxide)][oxide] = value;
    });

    var silica = result.ro2.SiO2 || 0;
    var alumina = result.r2o3.Al2O3 || 0;
    if (alumina > 0) result.siAl = silica / alumina;

    return result;
  }

  /* COE in x10^-6 / degC, from the as-fired oxide percentages. Estimate only. */
  function estimateCoe(umf) {
    var total = 0;
    Object.keys(umf.firedOxideWtPct).forEach(function (oxide) {
      var weightFraction = umf.firedOxideWtPct[oxide] / 100;
      var factor = 0;
      if (Object.prototype.hasOwnProperty.call(COE_HIGH_CONFIDENCE, oxide)) {
        factor = COE_HIGH_CONFIDENCE[oxide];
      } else if (oxide === "B2O3") {
        factor = COE_B2O3;
      } else if (Object.prototype.hasOwnProperty.call(COE_SUPPLEMENTARY, oxide)) {
        factor = COE_SUPPLEMENTARY[oxide];
      }
      total += weightFraction * factor;
    });
    return { x10_6: total, x10_7: total * 10 };
  }

  /* The numbers the screen shows, for one recipe. */
  function summarize(items) {
    var umf = computeUmf(items);
    return {
      umf: umf,
      siAl: umf.siAl,
      coe: estimateCoe(umf),
      firedOxideWtPct: umf.firedOxideWtPct,
      warnings: umf.warnings
    };
  }

  global.Glaze = {
    MOLECULAR_WEIGHTS: MOLECULAR_WEIGHTS,
    oxideRole: oxideRole,
    umfOf: umfOf,
    computeUmf: computeUmf,
    estimateCoe: estimateCoe,
    summarize: summarize
  };
})(window);
