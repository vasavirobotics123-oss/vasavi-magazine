(() => {
  const $ = (id) => document.getElementById(id);
  const intro = $("intro");
  const reader = $("reader");
  const flipbookEl = $("flipbook");
  const loading = $("loading");
  const errorBox = $("error");
  const currentEl = $("pageCurrent");
  const totalEl = $("pageTotal");
  let pdfDoc = null;
  let pageFlip = null;
  let rendering = new Map();
  let opened = false;

  const pdfUrl = window.MAGAZINE_CONFIG?.pdfUrl || "./magzine.pdf.pdf";
  const workerUrl = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  function showError(message) {
    loading.classList.add("hidden");
    errorBox.textContent = message;
    errorBox.classList.remove("hidden");
  }

  function makePetals() {
    const layer = $("petals");
    for (let i = 0; i < 26; i++) {
      const p = document.createElement("span");
      p.className = "petal";
      p.style.left = (Math.random() * 100) + "%";
      p.style.animationDelay = (Math.random() * .9) + "s";
      p.style.animationDuration = (2 + Math.random() * 1.5) + "s";
      layer.appendChild(p);
    }
  }

  function startOpening() {
    if (opened) return;
    opened = true;
    $("openNow").disabled = true;
    intro.classList.add("cutting");
    makePetals();
    window.setTimeout(() => intro.classList.add("opening"), 1200);
    window.setTimeout(() => {
      intro.classList.add("hidden");
      reader.classList.remove("hidden");
      loadMagazine();
    }, 2250);
  }

  async function renderPage(pageNumber, canvas) {
    if (!pdfDoc || rendering.has(pageNumber)) return rendering.get(pageNumber);
    const task = (async () => {
      const page = await pdfDoc.getPage(pageNumber);
      const parent = canvas.parentElement;
      const width = parent.clientWidth || 600;
      const height = parent.clientHeight || 780;
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(width / base.width, height / base.height);
      const viewport = page.getViewport({ scale: scale * (window.devicePixelRatio || 1) });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      const context = canvas.getContext("2d", { alpha: false });
      await page.render({ canvasContext: context, viewport }).promise;
      page.cleanup();
    })().finally(() => rendering.delete(pageNumber));
    rendering.set(pageNumber, task);
    return task;
  }

  async function renderNearby(index) {
    const isMobile = window.matchMedia("(max-width: 650px)").matches;
    const first = Math.max(1, index + 1);
    const last = Math.min(pdfDoc.numPages, first + (isMobile ? 3 : 4));
    const jobs = [];
    for (let n = first; n <= last; n++) {
      const canvas = document.querySelector('canvas[data-page="' + n + '"]');
      if (canvas && canvas.dataset.rendered !== "yes") {
        canvas.dataset.rendered = "yes";
        jobs.push(renderPage(n, canvas).catch(() => { canvas.dataset.rendered = "no"; }));
      }
    }
    await Promise.all(jobs);
  }

  function updateControls(pageIndex) {
    if (!pdfDoc) return;
    // PageFlip reports a zero-based page index. Display that page as a one-based PDF page number.
    const shownPage = Math.min(pdfDoc.numPages, pageIndex + 1);
    currentEl.textContent = String(shownPage);
    totalEl.textContent = String(pdfDoc.numPages);
    $("prevBtn").disabled = pageIndex <= 0;
    $("nextBtn").disabled = pageIndex >= pdfDoc.numPages - 1;
  }
  async function loadMagazine() {
    try {
      if (!window.pdfjsLib) throw new Error("The PDF reader library did not load. Refresh the page and try again.");
      if (!window.St) throw new Error("The page-turn library did not load. Refresh the page and try again.");
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
      // Fetch the file ourselves and verify that the browser received PDF bytes.
      const response = await fetch(pdfUrl, { cache: "no-store" });
      if (!response.ok) {
        throw new Error("PDF download failed: HTTP " + response.status + " " + response.statusText);
      }

      const contentType = response.headers.get("content-type") || "unknown";
      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const signature = new TextDecoder("ascii").decode(bytes.slice(0, 5));

      if (signature !== "%PDF-") {
        const preview = new TextDecoder("utf-8").decode(bytes.slice(0, 100));
        throw new Error(
          "The website did not send PDF data. Received " + contentType +
          " (" + bytes.length + " bytes). First characters: " + preview
        );
      }

      if (bytes.length < 1000) {
        throw new Error("The downloaded PDF is unexpectedly small (" + bytes.length + " bytes).");
      }

      // Give PDF.js the exact binary bytes received from GitHub Pages.
      pdfDoc = await window.pdfjsLib.getDocument({
        data: bytes,
        isEvalSupported: false
      }).promise;
      totalEl.textContent = String(pdfDoc.numPages);

      const mobile = window.matchMedia("(max-width: 650px)").matches;
      const pageWidth = mobile ? 420 : 520;
      const pageHeight = Math.round(pageWidth * 11 / 8.5);
      flipbookEl.style.height = Math.min(window.innerHeight * .72, pageHeight) + "px";
      for (let n = 1; n <= pdfDoc.numPages; n++) {
        const page = document.createElement("div");
        page.className = "page";
        page.dataset.density = "soft";
        const canvas = document.createElement("canvas");
        canvas.dataset.page = String(n);
        page.appendChild(canvas);
        flipbookEl.appendChild(page);
      }

      pageFlip = new window.St.PageFlip(flipbookEl, {
        width: pageWidth,
        height: pageHeight,
        size: "stretch",
        minWidth: 280,
        maxWidth: 650,
        minHeight: 360,
        maxHeight: 850,
        maxShadowOpacity: 0.35,
        showCover: true,
        mobileScrollSupport: false,
        usePortrait: mobile,
        drawShadow: true,
        flippingTime: 850,
        startPage: 0
      });
      pageFlip.loadFromHTML(flipbookEl.querySelectorAll(".page"));
      pageFlip.on("flip", () => {
        // Read the actual page index from the PageFlip instance, not the event payload.
        const index = pageFlip.getCurrentPageIndex();
        updateControls(index);
        renderNearby(index);
      });
      loading.classList.add("hidden");
      updateControls(0);
      await renderNearby(0);
    } catch (err) {
      showError(err?.message || "The magazine could not be loaded.");
    }
  }

  $("openNow").addEventListener("click", startOpening);
  $("nextBtn").addEventListener("click", (event) => {
    event.preventDefault();
    if (pageFlip && pdfDoc && pageFlip.getCurrentPageIndex() < pdfDoc.numPages - 1) {
      pageFlip.turnToNextPage();
      const index = pageFlip.getCurrentPageIndex();
      updateControls(index);
      renderNearby(index);
    }
  });
  $("prevBtn").addEventListener("click", (event) => {
    event.preventDefault();
    if (pageFlip && pageFlip.getCurrentPageIndex() > 0) {
      pageFlip.turnToPrevPage();
      const index = pageFlip.getCurrentPageIndex();
      updateControls(index);
      renderNearby(index);
    }
  });
  $("homeBtn").addEventListener("click", () => {
    reader.classList.add("hidden");
    intro.classList.remove("hidden", "cutting", "opening");
    $("openNow").disabled = false;
    opened = false;
  });
  $("fullscreenBtn").addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) await reader.requestFullscreen();
      else await document.exitFullscreen();
    } catch (_) {}
  });
  document.addEventListener("keydown", (event) => {
    if (reader.classList.contains("hidden")) return;
    if (event.key === "ArrowRight") pageFlip?.flipNext();
    if (event.key === "ArrowLeft") pageFlip?.flipPrev();
  });
  window.addEventListener("resize", () => {
    if (pageFlip && pdfDoc) renderNearby(pageFlip.getCurrentPageIndex());
  });
})();
