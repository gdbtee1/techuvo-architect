import {budgetSummaryV20,categoryTotalsV20} from "../../engine/estimating/budgetScenariosV8020";
import "./BudgetEstimateV8020.css";
import {benchmarkV19,normalizeTierV19,tierLinesV19,orderQuantityV19,ESTIMATE_DISCLAIMER_V19,type FinishTierV19} from "../../engine/estimating/tierPricingV8019";
// TECHUVO_ESTIMATE_AUTOSAVE_V8018

import {
  readEstimateV18,
  writeEstimateV18,
  emptyEstimateV18,
  normalizeEstimateV18
} from "../../engine/estimating/estimatePersistenceV8018";

import { useMemo, useState, useEffect, useRef } from "react";

import type { FloorPlan } from "../../types/architecture";

import {
  materialCatalogV66,
  type SurfaceV66
} from "../../engine/estimating/materialPricingV8016B66";

import {
  constructionTakeoffV17,
  calculateLineV17,
  calculateTotalV17,
  defaultPriceV17,
  validNumberV17,
  type EstimateLineV17,
  type EstimateUnitV17,
  type PriceInputV17
} from "../../engine/estimating/constructionEstimateV8017";

import "./PriceEstimatorV66.css";
import "./PriceEstimatorV8017.css";

const money = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2
  });

const number = (n: number) =>
  n.toLocaleString("en-US", {
    maximumFractionDigits: 2
  });

const escapeHtml = (value: unknown) =>
  String(value).replace(/[&<>"']/g, character =>
    ({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#39;"
    })[character] ?? character
  );

function csvCell(value: unknown) {
  let s = String(value ?? "");

  // Prevent spreadsheet formula injection.
  if (/^\s*[=+\-@]/.test(s)) s = "'" + s;

  return '"' + s.replaceAll('"','""') + '"';
}

function downloadCsv(filename: string, rows: unknown[][]) {
  const content = "\uFEFF" +
    rows.map(row => row.map(csvCell).join(",")).join("\r\n");

  const url = URL.createObjectURL(
    new Blob([content], {
      type: "text/csv;charset=utf-8"
    })
  );

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PriceEstimatorV66(props: {
  plan: FloorPlan;
  onClose: () => void;
}) {
  return <EstimatorSessionV18 key={props.plan.id} {...props}/>;
}

function EstimatorSessionV18({
  plan,
  onClose
}: {
  plan: FloorPlan;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const restoreInputV18 = useRef<HTMLInputElement>(null);

  const [savedEstimate] = useState(
    () => readEstimateV18(plan.id)
  );

  const [saveStatus,setSaveStatus] = useState(
    "Saving locally..."
  );

  const [tab,setTab] =
    useState<"project"|"calculator">("project");

  const [prices,setPrices] =
    useState<Record<string,PriceInputV17>>(savedEstimate.prices);

  const [manualLines,setManualLines] =
    useState<EstimateLineV17[]>(savedEstimate.manualLines);

  const [tier,setTier]=useState<FinishTierV19>(normalizeTierV19(savedEstimate.tier));
  const [wasteOverride,setWasteOverride]=useState(savedEstimate.wasteOverride??"");
  const [budget,setBudget]=useState(savedEstimate.budget??"");
  const [filter,setFilter] = useState("all");
  const [tax,setTax] = useState(savedEstimate.tax);
  const [markup,setMarkup] = useState(savedEstimate.markup);
  const [contingency,setContingency] = useState(savedEstimate.contingency);

  const [manualName,setManualName] = useState("");
  const [manualQuantity,setManualQuantity] = useState("1");
  const [manualUnit,setManualUnit] =
    useState<EstimateUnitV17>("ft²");

  const [surface,setSurface] = useState<SurfaceV66>("floor");
  const [materialA,setMaterialA] = useState("oak-natural");
  const [materialB,setMaterialB] = useState("ceramic-tile");
  const [rateA,setRateA] = useState("");
  const [rateB,setRateB] = useState("");
  const [area,setArea] = useState("100");

  useEffect(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }

    dialog.current?.showModal();
  }, []);

  useEffect(() => {

    const saved = writeEstimateV18(plan.id,{
      version:1,
      tier,wasteOverride,budget,
      prices,
      manualLines,
      tax,
      markup,
      contingency
    });

    setSaveStatus(
      saved
        ? "Estimate saved on this device"
        : "Local storage unavailable · export a backup"
    );

  },[
    plan.id,
    tier,wasteOverride,budget,
    prices,
    manualLines,
    tax,
    markup,
    contingency
  ]);

  function resetEstimateV18() {
    if (!window.confirm(
      "Reset saved pricing, custom items and adjustments for this property?"
    )) return;

    const empty = emptyEstimateV18();

    setTier(normalizeTierV19(empty.tier));
    setWasteOverride(empty.wasteOverride??"");
    setBudget(empty.budget??"");
    setPrices(empty.prices);
    setManualLines(empty.manualLines);
    setTax(empty.tax);
    setMarkup(empty.markup);
    setContingency(empty.contingency);
    setFilter("all");
  }

  function backupEstimateV18() {
    const content = {
      version:1,
      projectId:plan.id,
      projectName:plan.name,
      tier,wasteOverride,budget,
      prices,
      manualLines,
      tax,
      markup,
      contingency
    };

    const url = URL.createObjectURL(
      new Blob(
        [JSON.stringify(content,null,2)],
        {type:"application/json"}
      )
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = "techuvo-estimate-settings.json";
    link.click();

    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  // TECHUVO_ESTIMATE_RESTORE_V8018

  async function restoreEstimateV18(file: File) {

    try {
      if (file.size > 2_000_000) {
        throw new Error("Estimate backup is too large.");
      }

      const raw = JSON.parse(await file.text());

      if (
        !raw ||
        typeof raw !== "object" ||
        raw.version !== 1
      ) {
        throw new Error("Unsupported estimate backup.");
      }

      if (raw.projectId !== plan.id) {
        throw new Error(
          "This backup belongs to a different project."
        );
      }

      const restored = normalizeEstimateV18(raw);

      if (!window.confirm(
        "Replace the current estimate settings with this backup?"
      )) return;

      setTier(normalizeTierV19(restored.tier));
      setWasteOverride(restored.wasteOverride??"");
      setBudget(restored.budget??"");
      setPrices(restored.prices);
      setManualLines(restored.manualLines);
      setTax(restored.tax);
      setMarkup(restored.markup);
      setContingency(restored.contingency);
      setFilter("all");

    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Unable to restore estimate settings."
      );
    }
  }

  const takeoff = useMemo(
    () => constructionTakeoffV17(plan),
    [plan]
  );

  const lines = useMemo(()=>tierLinesV19([...takeoff.lines,...manualLines],tier,wasteOverride),[takeoff,manualLines,tier,wasteOverride]);

  const effectivePrice=(line:EstimateLineV17):PriceInputV17=>{
    const stored=prices[line.key],base=defaultPriceV17(line);
    return stored?{...stored,installed:stored.automaticRateV19?base.installed:stored.installed,waste:stored.automaticWasteV19?base.waste:stored.waste}:base;
  };
  const totals = calculateTotalV17(
    lines,
    prices,
    Number(tax),
    Number(markup),
    Number(contingency)
  );

  const budgetSummary=budgetSummaryV20(budget,totals.total);
  const breakdown=categoryTotalsV20(lines,prices);
  const categories = [
    ...new Set(lines.map(line => line.category))
  ];

  const visibleLines = lines.filter(line =>
    filter === "all" ||
    line.category === filter ||
    (
      filter === "unpriced" &&
      !calculateLineV17(
        line, effectivePrice(line)
      )
    )
  );

  function updatePrice(
    line: EstimateLineV17,
    changes: Partial<PriceInputV17>
  ) {
    setPrices(previous => ({
      ...previous,
      [line.key]: {
        ...effectivePrice(line),
        ...changes,
        automaticRateV19: changes.installed!==undefined||changes.mode!==undefined||changes.material!==undefined||changes.labor!==undefined ? false : previous[line.key]?.automaticRateV19??!previous[line.key],
        automaticWasteV19: changes.waste!==undefined?false:previous[line.key]?.automaticWasteV19??!previous[line.key]
      }
    }));
  }

  function addManualLine() {
    const quantity = validNumberV17(manualQuantity);

    if (!manualName.trim() || quantity === null || quantity <= 0) {
      return;
    }

    const id = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`;

    setManualLines(previous => [...previous,{
      key: `manual:${id}`,
      name: manualName.trim(),
      category: "custom",
      quantity,
      unit: manualUnit,
      rate: null
    }]);

    setManualName("");
    setFilter("all");
  }

  function exportRows() {
    return lines.map(line => {
      const price = effectivePrice(line);
      const cost = calculateLineV17(line,price);

      return [
        line.category,
        line.name,
        line.quantity.toFixed(3),
        line.unit,
        line.unit==="ft²"?orderQuantityV19(line.quantity,price.waste).toFixed(3):"",
        prices[line.key]&&!prices[line.key].automaticRateV19?"Custom":line.rateOriginV19??"Manual",
        price.mode,
        price.mode === "installed" ? price.installed : "",
        price.mode === "separate" ? price.material : "",
        price.mode === "separate" ? price.labor : "",
        line.unit==="ft²"||price.mode==="separate" ? price.waste : "",
        cost?.material.toFixed(2) ?? "",
        cost?.labor.toFixed(2) ?? "",
        cost?.combined.toFixed(2) ?? "",
        cost?.total.toFixed(2) ?? "Pricing required",
        line.note ?? "",
        line.source ?? ""
      ];
    });
  }

  function exportCsv() {
    downloadCsv("techuvo-construction-estimate.csv",[
      ["Project",plan.name],
      ["Finish tier",tier],
      ["Target budget USD",budgetSummary?.target??""],
      ["Remaining against priced scope USD",budgetSummary?.remaining??""],
      ["Disclaimer",ESTIMATE_DISCLAIMER_V19],
      ["Scope","Preliminary estimate; not a construction quote"],
      [],
      [
        "Category","Item","Net quantity","Unit","Order quantity","Rate origin","Price mode",
        "Installed unit price","Material unit price",
        "Labor unit price","Waste percent",
        "Material cost","Labor cost","Combined cost",
        "Subtotal USD","Note","Source"
      ],
      ...exportRows(),
      [],
      ["Priced subtotal",totals.subtotal.toFixed(2)],
      ["Material tax",totals.tax.toFixed(2)],
      ["Markup",totals.markup.toFixed(2)],
      ["Contingency",totals.contingency.toFixed(2)],
      ["Estimated priced scope",totals.total.toFixed(2)],
      ["Unpriced lines",totals.unpriced],
      [],
      ["Category","Priced subtotal before project adjustments","Unpriced lines"],
      ...breakdown.map(row=>[row.category,row.subtotal.toFixed(2),row.unpriced]),
      ...takeoff.warnings.map(note => ["Review note",note])
    ]);
  }

  function printEstimate() {
    const page = window.open("","_blank");

    if (!page) {
      window.alert("Allow pop-ups to print your estimate.");
      return;
    }

    page.opener = null;

    const rows = lines.map(line => {
      const cost = calculateLineV17(
        line, effectivePrice(line)
      );

      return `<tr>
        <td>${escapeHtml(line.category)}</td>
        <td>${escapeHtml(line.name)}</td>
        <td>${number(line.quantity)} ${escapeHtml(line.unit)}</td>
        <td>${cost ? money(cost.total) : "Unpriced"}</td>
      </tr>`;
    }).join("");

    page.document.write(`<!doctype html>
      <html><head>
      <title>Techuvo Construction Estimate</title>
      <meta charset="utf-8">
      <style>
        body{font:13px system-ui;color:#182a31;margin:30px}
        h1{font-size:28px}
        table{width:100%;border-collapse:collapse}
        th,td{text-align:left;padding:8px;border-bottom:1px solid #ddd}
        th{background:#edf2f4}
        tr{break-inside:avoid}
        thead{display:table-header-group}
        .total{font-size:23px;font-weight:700}
        @media print{button{display:none}}
      </style></head><body>
      <strong>TECHUVO ARCHITECT</strong>
      <h1>Construction Cost Estimate</h1>
      <h2>${escapeHtml(plan.name)}</h2>
      <p>Finish tier: ${escapeHtml(tier)}. ${escapeHtml(ESTIMATE_DISCLAIMER_V19)}</p>
      <p>${totals.unpriced} line items require pricing.</p>

      <table>
      <thead><tr><th>Category</th><th>Item</th>
      <th>Quantity</th><th>Subtotal</th></tr></thead>
      <tbody>${rows}</tbody></table>

      <p>Materials: ${money(totals.material)}</p>
      <p>Labor: ${money(totals.labor)}</p>
      <p>Combined installed items: ${money(totals.combined)}</p>
      <p>Material tax: ${money(totals.tax)}</p>
      <p>Markup: ${money(totals.markup)}</p>
      <p>Contingency: ${money(totals.contingency)}</p>
      <p class="total">Estimated priced scope: ${money(totals.total)}</p>
      ${budgetSummary?`<p>Budget target: ${money(budgetSummary.target)} · ${budgetSummary.over?"Over by":"Remaining against priced scope"}: ${money(Math.abs(budgetSummary.remaining))}</p>`:""}
      <h3>Category subtotals (before project adjustments)</h3>
      <table><tbody>${breakdown.map(row=>`<tr><td>${escapeHtml(row.category)}</td><td>${money(row.subtotal)}</td><td>${row.unpriced} unpriced</td></tr>`).join("")}</tbody></table>
      <h3>Quantity review and exclusions</h3>
      <ul>${takeoff.warnings.map(
        note => `<li>${escapeHtml(note)}</li>`
      ).join("")}</ul>
      <button onclick="window.print()">Print / Save as PDF</button>
      </body></html>`);

    page.document.close();
    page.focus();
    setTimeout(() => page.print(),300);
  }

  const comparisonCatalog = materialCatalogV66.filter(item => {
    const extended = /^(roof|ceiling|exterior):/.test(item.id);

    return surface === "floor" || surface === "wall"
      ? !extended
      : item.id.startsWith(`${surface}:`);
  });

  const comparisonA = rateA.trim()
    ? validNumberV17(rateA)
    : benchmarkV19(materialA,surface,tier,materialCatalogV66.find(m=>m.id===materialA)?.name)?.rate ?? null;

  const comparisonB = rateB.trim()
    ? validNumberV17(rateB)
    : benchmarkV19(materialB,surface,tier,materialCatalogV66.find(m=>m.id===materialB)?.name)?.rate ?? null;

  const comparisonArea = validNumberV17(area) ?? 0;

  return <dialog
    ref={dialog}
    className="ta-estimator-v66 ta-estimator-v17"
    onCancel={event => {
      event.preventDefault();
      onClose();
    }}
  >
    <header className="ta-estimator-header-v66">
      <div>
        <small>TECHUVO ARCHITECT</small>
        <h2>Construction Estimate</h2>
        <span>{plan.name}</span>
      </div>

      <button onClick={onClose}>Close ×</button>
    </header>

    <nav className="ta-estimator-tabs-v66">
      <button aria-pressed={tab==="project"}
        onClick={()=>setTab("project")}>
        Project estimate
      </button>
      <button aria-pressed={tab==="calculator"}
        onClick={()=>setTab("calculator")}>
        Material comparison
      </button>
    </nav>

    <div className="ta-estimate-actions-v17">
      <label>Finish tier <select value={tier} onChange={e=>setTier(normalizeTierV19(e.target.value))}>
        <option value="standard">Standard</option><option value="premium">Premium</option><option value="luxury">Luxury</option>
      </select></label>
      <label>Default order waste <select value={wasteOverride} onChange={e=>setWasteOverride(e.target.value)}>
        <option value="">Automatic (10% / stone 15%)</option><option value="10">10%</option><option value="15">15%</option><option value="20">20%</option><option value="0">0%</option>
      </select></label>
    </div>
    {tab === "project" ? <>

      <section className="ta-cost-summary-v17">
        <small>ESTIMATED PRICED SCOPE</small>
        <strong>{money(totals.total)}</strong>

        <span>
          {lines.length} line items · {totals.unpriced} unpriced
        </span>

        <span>
          {takeoff.warnings.length} quantity review notices
        </span>
      </section>

      <section className="ta-budget-v20">
        <label>Target project budget (USD)
          <input type="number" min="0" max="1000000000" step="100" inputMode="decimal" placeholder="Set a budget" value={budget} onChange={e=>setBudget(e.target.value)}/>
        </label>
        {budgetSummary&&<>
          <div className="ta-budget-meter-v20" role="progressbar" aria-label="Priced share of budget" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.round(budgetSummary.percent))}>
            <span style={{width:Math.min(100,budgetSummary.percent)+"%",background:budgetSummary.over?"#a44a35":"#458b7c"}}/>
          </div>
          <strong>{budgetSummary.over?"Over budget by ":"Remaining against priced scope: "}{money(Math.abs(budgetSummary.remaining))}</strong>
          <small>{budgetSummary.percent.toFixed(1)}% of target · excludes unpriced and unmeasured work</small>
        </>}
        <details>
          <summary>Category cost breakdown</summary>
          <small>Priced subtotals before project adjustments. Select a category to filter items.</small>
          {breakdown.map(row=><button type="button" key={row.category} className="ta-budget-category-v20" onClick={()=>setFilter(row.category)}>
            <span>{row.category}<small>{row.unpriced} unpriced</small></span><b>{money(row.subtotal)}</b>
          </button>)}
        </details>
      </section>
      <div className="ta-cost-grid-v17">
        {[
          ["Materials",totals.material],
          ["Labor",totals.labor],
          ["Combined installed",totals.combined],
          ["Adjustments",totals.tax+totals.markup+totals.contingency]
        ].map(([label,value]) =>
          <div key={String(label)}>
            <small>{label}</small>
            <b>{money(Number(value))}</b>
          </div>
        )}
      </div>

      <p className="ta-estimate-note-v17">
        {ESTIMATE_DISCLAIMER_V19} Unpriced and excluded items are not included.
      </p>

      <div className="ta-estimate-actions-v17">
        <button onClick={exportCsv}>Export CSV</button>
        <button onClick={backupEstimateV18}>Backup settings</button>

        <button onClick={()=>restoreInputV18.current?.click()}>
          Restore settings
        </button>

        <input
          ref={restoreInputV18}
          type="file"
          accept=".json,application/json"
          hidden
          style={{display:"none"}}
          onChange={event=>{
            const file = event.target.files?.[0];

            if (file) void restoreEstimateV18(file);

            event.target.value = "";
          }}
        />
        <button onClick={printEstimate}>Print / PDF</button>

        <select value={filter}
          aria-label="Filter estimate"
          onChange={e=>setFilter(e.target.value)}>
          <option value="all">All categories</option>
          <option value="unpriced">Unpriced only</option>
          {categories.map(category =>
            <option key={category} value={category}>
              {category}
            </option>
          )}
        </select>
      </div>

      <div className="ta-cost-lines-v17">
        {visibleLines.map(line => {
          const price = effectivePrice(line);
          const cost = calculateLineV17(line,price);

          return <article key={line.key}>
            <div className="ta-cost-line-header-v17">
              <div>
                <small>{line.category.toUpperCase()}</small>
                <strong>{line.name}</strong>
                <span>{line.unit==="ft²"?"Net area: ":""}{number(line.quantity)} {line.unit}</span>
                {line.unit==="ft²"&&<span>Order: {number(orderQuantityV19(line.quantity,price.waste))} ft²</span>}
                <small>{prices[line.key]&&!prices[line.key].automaticRateV19?"Custom":line.rateOriginV19==="surface"?"Surface estimate":line.rateOriginV19==="family"?"Family estimate":line.rateOriginV19==="allowance"?"Planning allowance":line.rateOriginV19==="benchmark"?"Tier benchmark":"Manual pricing"}</small>
              </div>

              <b>{cost ? money(cost.total) : "Pricing required"}</b>
            </div>

            {prices[line.key]&&<button type="button" onClick={()=>setPrices(previous=>{
              const next={...previous};delete next[line.key];return next;
            })}>Reset to tier benchmark</button>}
            {price.mode==="installed"&&line.unit==="ft²"&&<label>Order waste (%; not added to installed labor)
              <input type="number" min="0" max="1000" value={price.waste}
                onChange={e=>updatePrice(line,{waste:e.target.value})}/>
            </label>}
            <label>Calculation method
              <select value={price.mode}
                onChange={e=>updatePrice(line,{
                  mode:e.target.value as PriceInputV17["mode"]
                })}>
                <option value="installed">Combined installed price</option>
                <option value="separate">Separate material and labor</option>
              </select>
            </label>

            {price.mode === "installed" ?
              <label>Installed price ($/{line.unit})
                <input type="number" min="0" step="0.01"
                  value={price.installed}
                  placeholder="Enter rate"
                  onChange={e=>updatePrice(line,{
                    installed:e.target.value
                  })}/>
              </label>
              :
              <div className="ta-rate-grid-v17">
                <label>Material ($/{line.unit})
                  <input type="number" min="0" step="0.01"
                    value={price.material}
                    onChange={e=>updatePrice(line,{
                      material:e.target.value
                    })}/>
                </label>

                <label>Labor ($/{line.unit})
                  <input type="number" min="0" step="0.01"
                    value={price.labor}
                    onChange={e=>updatePrice(line,{
                      labor:e.target.value
                    })}/>
                </label>

                <label>Material waste (%)
                  <input type="number" min="0" max="1000"
                    value={price.waste}
                    onChange={e=>updatePrice(line,{
                      waste:e.target.value
                    })}/>
                </label>
              </div>
            }

            {line.note && <small>{line.note}</small>}

            {line.source && <a href={line.source}
              target="_blank" rel="noreferrer">
              Pricing benchmark
            </a>}

            {line.key.startsWith("manual:") &&
              <button type="button"
                onClick={()=>setManualLines(previous =>
                  previous.filter(item=>item.key!==line.key)
                )}>
                Remove item
              </button>
            }
          </article>;
        })}
      </div>

      <details className="ta-estimate-section-v17">
        <summary>Add custom construction items</summary>

        {takeoff.siteGroundSqft !== null && <p>
          Site ground area reference:
          {" "}{number(takeoff.siteGroundSqft)} ft².
          This is not a net landscaping measurement.
          Enter only the area actually being installed.
        </p>}

        <label>Item description
          <input value={manualName}
            placeholder="Sod, foundation, plumbing..."
            onChange={e=>setManualName(e.target.value)}/>
        </label>

        <div className="ta-rate-grid-v17">
          <label>Quantity
            <input type="number" min="0"
              value={manualQuantity}
              onChange={e=>setManualQuantity(e.target.value)}/>
          </label>

          <label>Unit
            <select value={manualUnit}
              onChange={e=>setManualUnit(
                e.target.value as EstimateUnitV17
              )}>
              <option value="ft²">Square feet</option>
              <option value="ft">Linear feet</option>
              <option value="each">Each</option>
              <option value="lot">Lump sum</option>
            </select>
          </label>
        </div>

        <button onClick={addManualLine}>Add item</button>
      </details>

      <details className="ta-estimate-section-v17">
        <summary>Project adjustments</summary>

        <label>Material tax (%)
          <input type="number" min="0" step="0.1" value={tax}
            onChange={e=>setTax(e.target.value)}/>
        </label>

        <label>Contractor markup (%)
          <input type="number" min="0" step="0.1" value={markup}
            onChange={e=>setMarkup(e.target.value)}/>
        </label>

        <label>Contingency (%)
          <input type="number" min="0" step="0.1"
            value={contingency}
            onChange={e=>setContingency(e.target.value)}/>
        </label>

        <p>
          Subtotal: {money(totals.subtotal)} ·
          Tax: {money(totals.tax)} ·
          Markup: {money(totals.markup)} ·
          Contingency: {money(totals.contingency)}
        </p>
      </details>

      <details className="ta-estimate-section-v17">
        <summary>Quantity review and exclusions</summary>
        <ul>
          {takeoff.warnings.map(note=>
            <li key={note}>{note}</li>
          )}
        </ul>
      </details>

    </> : <section className="ta-compare-v17">

      <label>Surface category
        <select value={surface}
          onChange={e=>{
            const value = e.target.value as SurfaceV66;

            setSurface(value);

            const defaults: Record<SurfaceV66,[string,string]> = {
              floor:["oak-natural","ceramic-tile"],
              wall:["plaster-white","oak-panel"],
              roof:["roof:shingle-charcoal","roof:metal-black"],
              ceiling:["ceiling:paint-white","ceiling:wood"],
              exterior:["exterior:concrete","exterior:stone-pavers"]
            };

            setMaterialA(defaults[value][0]);
            setMaterialB(defaults[value][1]);
            setRateA("");
            setRateB("");
          }}>
          <option value="floor">Floor</option>
          <option value="wall">Wall</option>
          <option value="roof">Roof</option>
          <option value="ceiling">Ceiling</option>
          <option value="exterior">Exterior</option>
        </select>
      </label>

      <label>Surface area (ft²)
        <input type="number" min="0" value={area}
          onChange={e=>setArea(e.target.value)}/>
      </label>

      <div className="ta-compare-grid-v17">
        {[
          {
            title:"Option A",
            material:materialA,
            setMaterial:setMaterialA,
            rate:rateA,
            setRate:setRateA,
            benchmark:comparisonA
          },
          {
            title:"Option B",
            material:materialB,
            setMaterial:setMaterialB,
            rate:rateB,
            setRate:setRateB,
            benchmark:comparisonB
          }
        ].map(option=>
          <article key={option.title}>
            <strong>{option.title}</strong>

            <select value={option.material}
              onChange={e=>{
                option.setMaterial(e.target.value);
                option.setRate("");
              }}>
              {comparisonCatalog.map(item=>
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              )}
            </select>

            <label>Installed price ($/ft²)
              <input type="number" min="0" step="0.01"
                value={option.rate}
                placeholder={
                  option.benchmark?.toString() ?? "Enter rate"
                }
                onChange={e=>option.setRate(e.target.value)}/>
            </label>

            <b>{option.benchmark===null
              ? "Pricing required"
              : money(comparisonArea*option.benchmark)}</b>
          </article>
        )}
      </div>

      {comparisonA!==null && comparisonB!==null &&
        <section className="ta-cost-summary-v17">
          <small>PRICE DIFFERENCE</small>
          <strong>{money(
            Math.abs(comparisonA-comparisonB)*comparisonArea
          )}</strong>
          <span>
            {comparisonA===comparisonB
              ? "Both options cost the same."
              : comparisonA<comparisonB
                ? "Option A is less expensive."
                : "Option B is less expensive."}
          </span>
        </section>
      }

    </section>}

    <footer>
      <div>{saveStatus}</div>
      <div>
        Preliminary USD planning estimates.
        Confirm supplier prices and measured quantities.
      </div>
      <button onClick={resetEstimateV18}>
        Reset estimate
      </button>
    </footer>
  </dialog>;
}
