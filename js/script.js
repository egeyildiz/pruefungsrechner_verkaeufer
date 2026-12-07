document.addEventListener("DOMContentLoaded", () => {
    const berechnenBtn = document.getElementById("berechnen-btn");
    const resetBtn = document.getElementById("reset-btn");
    const ergebnis = document.getElementById("ergebnis");
    const ergebnisContainer = document.getElementById("ergebnis-container");
    const verdict = document.getElementById("verdict");
    const summeErgebnisse = document.getElementById("summe-ergebnisse");
    const summeNote = document.getElementById("summe-note");

    // Gewichtung der Prüfungsbereiche nach § 18 Abs. 1 VerkEHKflAusbV (Summe = 100)
    const FAKTOREN = [25, 15, 10, 50];

    // Bestehensregeln nach § 18 Abs. 2 VerkEHKflAusbV
    const BESTEHENSGRENZE = 50; // mindestens „ausreichend"
    const UNGENUEGEND_GRENZE = 30; // unter 30 Punkten = „ungenügend"
    const TOLERANZ = 1e-9; // Schutz vor Rundungsfehlern bei der MEPR-Gewichtung

    function erreichtAusreichend(punkte) {
        return punkte >= BESTEHENSGRENZE - TOLERANZ;
    }

    function istUngenuegend(punkte) {
        return punkte < UNGENUEGEND_GRENZE - TOLERANZ;
    }

    // Prüft alle Voraussetzungen: Gesamtergebnis, Fachgespräch, zwei von drei
    // schriftlichen Bereichen und kein Bereich „ungenügend"
    function pruefeBestanden(endPunkte, gesamtpunktzahl) {
        const fehlgruende = [];
        const schriftlicheBereiche = endPunkte.slice(0, 3);
        const fachgespraech = endPunkte[3];
        const ausreichendBestanden = schriftlicheBereiche.filter(erreichtAusreichend).length;

        if (!erreichtAusreichend(gesamtpunktzahl)) {
            fehlgruende.push("Gesamtergebnis unter 50 Punkten");
        }

        if (!erreichtAusreichend(fachgespraech)) {
            fehlgruende.push("Fachgespräch unter 50 Punkten");
        }

        if (ausreichendBestanden < 2) {
            fehlgruende.push(
                "weniger als zwei der drei schriftlichen Prüfungsbereiche mit mindestens 50 Punkten"
            );
        }

        if (endPunkte.some(istUngenuegend)) {
            fehlgruende.push("mindestens ein Prüfungsbereich unter 30 Punkten");
        }

        return { bestanden: fehlgruende.length === 0, fehlgruende };
    }

    // IHK-Notenschlüssel (Stand: Oktober 2014), absteigend nach Punkten
    const NOTEN_TABELLE = [
        [100, "1,0"], [98, "1,1"], [96, "1,2"], [94, "1,3"], [92, "1,4"],
        [91, "1,5"], [90, "1,6"], [89, "1,7"], [88, "1,8"], [87, "1,9"], [85, "2,0"],
        [84, "2,1"], [83, "2,2"], [82, "2,3"], [81, "2,4"], [80, "2,5"],
        [78, "2,6"], [77, "2,7"], [76, "2,8"], [74, "2,9"], [73, "3,0"], [71, "3,1"],
        [70, "3,2"], [68, "3,3"], [67, "3,4"], [66, "3,5"], [64, "3,6"], [62, "3,7"],
        [61, "3,8"], [59, "3,9"], [57, "4,0"], [55, "4,1"], [54, "4,2"], [52, "4,3"],
        [50, "4,4"], [49, "4,5"], [47, "4,6"], [45, "4,7"], [43, "4,8"], [41, "4,9"],
        [38, "5,0"], [36, "5,1"], [34, "5,2"], [32, "5,3"], [30, "5,4"], [29, "5,5"],
        [23, "5,6"], [17, "5,7"], [12, "5,8"], [6, "5,9"], [0, "6,0"]
    ];

    // Gesamtnote zum Durchschnitt: die IHK rundet auf ganze Punkte und liest dann die Tabelle
    function noteFuerPunkte(punkte) {
        const ganz = Math.round(punkte);
        const treffer = NOTEN_TABELLE.find((eintrag) => ganz >= eintrag[0]);
        return treffer ? treffer[1] : "6,0";
    }

    // ===== Theme-Umschalter =====
    const THEME_KEY = "prufungsrechner-theme";
    const themeToggle = document.getElementById("theme-toggle");

    function applyTheme(theme, persist) {
        const isDark = theme === "dark";

        document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");

        if (themeToggle) {
            themeToggle.setAttribute("aria-checked", isDark ? "true" : "false");
            themeToggle.setAttribute("aria-label", isDark ? "Dunkelmodus" : "Hellmodus");
        }

        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute("content", isDark ? "#0b0c10" : "#f5f7fb");

        if (persist) {
            try {
                localStorage.setItem(THEME_KEY, theme);
            } catch (e) {}
        }
    }

    applyTheme(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark", false);

    if (themeToggle) {
        themeToggle.addEventListener("click", () => {
            const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
            applyTheme(next, true);
        });
    }

    // Berechnung der Punkte, Ergebnisse und Noten
    function berechnen() {
        const punkte = [1, 2, 3, 4].map(
            (i) => parseFloat(document.getElementById(`punkte${i}`).value) || 0
        );

        // MEPR zählt nur, wenn das Feld ausgefüllt ist – 0 ist ein gültiges Ergebnis
        // und darf nicht wie „nicht angetreten" behandelt werden.
        const mepr = [1, 2, 3].map((i) => {
            const feld = document.getElementById(`mepr${i}`);
            if (!feld || feld.value.trim() === "") return null;
            const wert = parseFloat(feld.value);
            return Number.isFinite(wert) ? wert : null;
        });

        const endPunkteListe = [];
        let ergebnisSumme = 0;

        for (let i = 0; i < 4; i++) {
            let endPunkte = punkte[i];

            if (i < 3 && mepr[i] !== null) {
                endPunkte = (punkte[i] * 2 + mepr[i]) / 3;
            }

            endPunkteListe.push(endPunkte);

            const ergebnis1 = Math.round(endPunkte * FAKTOREN[i]);
            ergebnisSumme += ergebnis1;

            document.getElementById(`ergebnis1_${i + 1}`).textContent = ergebnis1;
            document.getElementById(`note${i + 1}`).textContent = calculateGrade(endPunkte);
        }

        summeErgebnisse.textContent = Math.round(ergebnisSumme);

        // Gesamtergebnis = gewichtete Summe; die Faktoren ergeben zusammen 100
        const durchschnittspunkte = ergebnisSumme / 100;
        const pruefung = pruefeBestanden(endPunkteListe, durchschnittspunkte);
        const bestanden = pruefung.bestanden;

        const gesamtnote = noteFuerPunkte(durchschnittspunkte);
        summeNote.textContent = gesamtnote;
        summeNote.title =
            "Ø " + durchschnittspunkte.toFixed(2).replace(".", ",") +
            " Punkte, gerundet " + Math.round(durchschnittspunkte) +
            " Punkte → Note " + gesamtnote;

        ergebnis.textContent = durchschnittspunkte.toFixed(2).replace(".", ",");
        verdict.textContent = bestanden ? "bestanden" : "nicht bestanden";
        verdict.className = "result-badge " + (bestanden ? "erfolg" : "nicht-erfolg");
        verdict.title = bestanden
            ? "Alle Voraussetzungen nach § 18 VerkEHKflAusbV erfüllt."
            : "Nicht bestanden: " + pruefung.fehlgruende.join("; ") + ".";
        ergebnisContainer.classList.toggle("is-pass", bestanden);
        ergebnisContainer.classList.toggle("is-fail", !bestanden);
    }

    // Alle Eingaben und Ergebnisse zurücksetzen
    function zuruecksetzen() {
        for (let i = 1; i <= 4; i++) {
            document.getElementById(`punkte${i}`).value = "";

            const meprField = document.getElementById(`mepr${i}`);
            if (meprField) meprField.value = "";

            document.getElementById(`ergebnis1_${i}`).textContent = "-";
            document.getElementById(`note${i}`).textContent = "-";
        }

        summeErgebnisse.textContent = "0";
        summeNote.textContent = "–";
        summeNote.removeAttribute("title");
        ergebnis.textContent = "–";
        verdict.textContent = "noch nicht berechnet";
        verdict.className = "result-badge is-neutral";
        verdict.removeAttribute("title");
        ergebnisContainer.classList.remove("is-pass", "is-fail");

        document.getElementById("punkte1").focus();
    }

    // Funktion für Notenberechnung
    function calculateGrade(punkte) {
        if (punkte >= 92) return 1;
        if (punkte >= 81) return 2;
        if (punkte >= 67) return 3;
        if (punkte >= 50) return 4;
        if (punkte >= 30) return 5;
        return 6;
    }

    // Auf den Rechtstext-Seiten gibt es keinen Rechner – dort nur den Theme-Switch bedienen
    if (berechnenBtn) {
        berechnenBtn.addEventListener("click", berechnen);
    }

    if (resetBtn) {
        resetBtn.addEventListener("click", zuruecksetzen);
    }
});
