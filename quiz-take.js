(function () {
  var API_BASE = "http://localhost:8080";

  function getToken() {
    try {
      var user = JSON.parse(sessionStorage.getItem("quizUser") || "null");
      return user ? String(user.token || "") : "";
    } catch (e) { return ""; }
  }

  function apiGet(path) {
    return fetch(API_BASE + path, {
      headers: { "X-Auth-Token": getToken() }
    }).then(function (res) {
      if (!res.ok) throw new Error("API error: " + res.status);
      return res.json();
    });
  }

  function getParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  /* ── Timer ─────────────────────────────────────────────────── */
  function startTimer(minutes, pill, display, onExpire) {
    if (!Number.isFinite(minutes) || minutes <= 0) {
      minutes = 20;
    }
    var remaining = minutes * 60;
    function render() {
      var m = Math.floor(remaining / 60).toString().padStart(2, "0");
      var s = (remaining % 60).toString().padStart(2, "0");
      display.textContent = m + ":" + s;
      if (pill) pill.classList.toggle("warning", remaining <= 60);
    }
    render();
    var iv = setInterval(function () {
      remaining -= 1;
      render();
      if (remaining <= 0) { clearInterval(iv); onExpire(); }
    }, 1000);
    return function () { clearInterval(iv); };
  }

  /* ── Score ──────────────────────────────────────────────────── */
  function calculateScore(form) {
    var questionCards = Array.prototype.slice.call(form.querySelectorAll(".question-card[data-question-id]"));
    var total = questionCards.length;
    var score = 0;

    questionCards.forEach(function (card) {
      var inputs = Array.prototype.slice.call(card.querySelectorAll('input[type="radio"], input[type="checkbox"]'));
      var correct = inputs
        .filter(function (input) { return input.dataset.correct === "true"; })
        .map(function (input) { return input.value; })
        .sort();
      var chosen = inputs
        .filter(function (input) { return input.checked; })
        .map(function (input) { return input.value; })
        .sort();

      var sameLength = correct.length === chosen.length;
      var sameValues = sameLength && correct.every(function (value, idx) { return value === chosen[idx]; });
      if (sameValues) {
        score += 1;
      }
    });

    return { score: score, total: total };
  }

  /* ── Render questions ───────────────────────────────────────── */
  function renderQuiz(quiz, questions, main, titleEl) {
    titleEl.textContent = quiz.title;
    document.title = quiz.title;
    main.innerHTML = "";

    /* meta bar */
    var meta = document.createElement("div");
    meta.className = "quiz-meta";
    var info = document.createElement("span");
    var moduleName = quiz.module || quiz.category || "General";
    var examType = quiz.examType || "General";
    var totalMarks = quiz.totalMarks || 100;
    info.textContent = moduleName + " · " + examType + " · " + totalMarks + " marks · " + questions.length + " questions · " + quiz.minutes + " min";
    var pill = document.createElement("div");
    pill.className = "timer-pill";
    var timerLabel = document.createElement("span");
    timerLabel.textContent = "Time left: ";
    var timerDisplay = document.createElement("span");
    timerDisplay.dataset.timeLeft = "";
    timerDisplay.textContent = "--:--";
    pill.appendChild(timerLabel);
    pill.appendChild(timerDisplay);
    meta.appendChild(info);
    meta.appendChild(pill);
    main.appendChild(meta);

    /* quiz form */
    var form = document.createElement("form");
    form.className = "quiz-page";
    form.dataset.quizTimer = "";
    form.dataset.durationMinutes = String(quiz.minutes);
    form.dataset.quizTitle = quiz.title;

    questions.forEach(function (q, qi) {
      var card = document.createElement("article");
      card.className = "question-card";
      card.dataset.questionId = String(q.id);
      var questionType = q.questionType === "MULTIPLE" ? "MULTIPLE" : "SINGLE";
      card.dataset.questionType = questionType;

      var qNum = document.createElement("p");
      qNum.className = "question-number";
      qNum.textContent = "Question " + (qi + 1) + " of " + questions.length;

      var qText = document.createElement("p");
      qText.className = "question-text";
      qText.textContent = q.text;

      var qHint = document.createElement("p");
      qHint.className = "quiz-instruction";
      qHint.textContent = questionType === "MULTIPLE"
        ? "Select all correct answers."
        : "Select one correct answer.";

      var optList = document.createElement("ul");
      optList.className = "option-list";

      (q.options || []).forEach(function (opt, oi) {
        var li = document.createElement("li");
        var label = document.createElement("label");
        var radio = document.createElement("input");
        radio.type = questionType === "MULTIPLE" ? "checkbox" : "radio";
        radio.name = "q" + q.id;
        radio.value = String(opt.id);
        if (opt.correct) radio.dataset.correct = "true";
        label.appendChild(radio);
        label.appendChild(document.createTextNode(" " + opt.text));
        li.appendChild(label);
        optList.appendChild(li);
      });

      card.appendChild(qNum);
      card.appendChild(qText);
      card.appendChild(qHint);
      card.appendChild(optList);
      form.appendChild(card);
    });

    /* actions */
    var actions = document.createElement("div");
    actions.className = "quiz-actions";
    var submitBtn = document.createElement("button");
    submitBtn.type = "submit";
    submitBtn.className = "btn-primary";
    submitBtn.textContent = "Submit Quiz";
    var cancelLink = document.createElement("a");
    cancelLink.href = "student-dashboard.html";
    cancelLink.className = "btn-outline";
    cancelLink.textContent = "Cancel";
    actions.appendChild(submitBtn);
    actions.appendChild(cancelLink);
    form.appendChild(actions);
    main.appendChild(form);

    /* timer */
    var stopTimer = startTimer(quiz.minutes, pill, timerDisplay, function () {
      alert("Time is up! Your quiz will be submitted now.");
      form.noValidate = true;
      form.requestSubmit();
    });

    /* submission */
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      stopTimer();
      var result = calculateScore(form);
      fetch(API_BASE + "/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Auth-Token": getToken()
        },
        body: JSON.stringify({
          quizTitle: quiz.title,
          score: result.score,
          total: result.total
        })
      }).catch(function () { console.error("Failed to save submission."); });
      alert("Quiz submitted!\nScore: " + result.score + " / " + result.total);
      window.location.href = "student-dashboard.html";
    }, { once: true });
  }

  /* ── Init ───────────────────────────────────────────────────── */
  document.addEventListener("DOMContentLoaded", function () {
    var quizId = getParam("id");
    var main = document.querySelector("[data-quiz-take-main]");
    var titleEl = document.querySelector("[data-quiz-take-title]");
    var loadingEl = document.querySelector("[data-quiz-take-loading]");

    if (!quizId) {
      if (loadingEl) loadingEl.textContent = "No quiz selected.";
      return;
    }

    Promise.all([
      apiGet("/api/quizzes/published/me/" + quizId),
      apiGet("/api/quizzes/" + quizId + "/questions")
    ]).then(function (results) {
      var quiz = results[0];
      var questions = results[1];
      if (!questions || questions.length === 0) {
        if (loadingEl) loadingEl.textContent = "This quiz has no questions yet.";
        return;
      }
      renderQuiz(quiz, questions, main, titleEl);
    }).catch(function (err) {
      if (loadingEl) {
        var message = "Failed to load quiz. Please try again.";
        if (err && /403|404/.test(String(err.message || ""))) {
          message = "You can only enroll in quizzes assigned to your faculty.";
        }
        loadingEl.textContent = message;
      }
      console.error(err);
    });
  });
})();
