(function () {
  var API_BASE = "http://localhost:8080";

  function getToken() {
    try {
      var user = JSON.parse(sessionStorage.getItem("quizUser") || "null");
      return user ? String(user.token || "") : "";
    } catch (e) {
      return "";
    }
  }

  function apiRequest(method, path, body) {
    var options = {
      method: method,
      headers: { "X-Auth-Token": getToken() }
    };
    if (body !== undefined) {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
    return fetch(API_BASE + path, options).then(function (res) {
      if (!res.ok) throw new Error("API error: " + res.status);
      var ct = res.headers.get("content-type");
      if (!ct || !ct.includes("application/json")) return null;
      return res.json();
    });
  }

  function createTag(tagName, className, text) {
    var element = document.createElement(tagName);
    if (className) element.className = className;
    if (typeof text === "string") element.textContent = text;
    return element;
  }

  function getToastStack() {
    var existing = document.querySelector(".admin-toast-stack");
    if (existing) return existing;

    var stack = createTag("div", "admin-toast-stack");
    stack.setAttribute("aria-live", "polite");
    stack.setAttribute("aria-atomic", "true");
    document.body.appendChild(stack);
    return stack;
  }

  function showToast(message, type) {
    var stack = getToastStack();
    var toast = createTag("div", "admin-toast " + (type || "success"), String(message || "Done"));
    stack.appendChild(toast);

    requestAnimationFrame(function () {
      toast.classList.add("show");
    });

    window.setTimeout(function () {
      toast.classList.remove("show");
      window.setTimeout(function () {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 220);
    }, 2800);
  }

  function formatDate(isoDate) {
    if (!isoDate) return "-";
    var d = new Date(isoDate);
    return isNaN(d.getTime()) ? isoDate : d.toLocaleString();
  }

  function formatDateLabel(isoDate) {
    if (!isoDate) return "TBA";
    var d = new Date(isoDate);
    return isNaN(d.getTime()) ? isoDate : d.toLocaleDateString();
  }

  function quizPlayHref(quiz) {
    return "quiz-take.html?id=" + encodeURIComponent(String(quiz.id));
  }

  function renderAdminList(quizzes, listElement, emptyElement) {
    listElement.innerHTML = "";
    if (!quizzes || quizzes.length === 0) {
      emptyElement.style.display = "block";
      return;
    }

    emptyElement.style.display = "none";
    quizzes.forEach(function (quiz) {
      var listItem = createTag("li", "admin-quiz-item");
      var infoWrap = createTag("div", "admin-quiz-info");
      var actionsWrap = createTag("div", "admin-quiz-actions");

      var name = createTag("strong", null, quiz.title);
      var details = createTag(
        "p",
        null,
        (quiz.module || quiz.category || "General") + " | " +
        "Faculty: " + (quiz.targetFaculty || "ALL") + " | " +
        (quiz.examType || "General") + " | " +
        String(quiz.totalMarks || 100) + " marks | " +
        quiz.questions + " questions | " +
        quiz.minutes + " min | " +
        "Date: " + formatDateLabel(quiz.scheduledDate) + " | " +
        (quiz.published ? "Published" : "Unpublished")
      );

      if (quiz.published) {
        listItem.classList.add("is-published");
      }

      var manageButton = createTag("button", "btn-outline btn-sm", "Manage Questions");
      manageButton.type = "button";
      manageButton.dataset.action = "manage";
      manageButton.dataset.quizId = String(quiz.id);

      var publishButton = createTag(
        "button",
        quiz.published ? "btn-outline btn-sm" : "btn-primary btn-sm",
        quiz.published ? "Unpublish" : "Publish"
      );
      publishButton.type = "button";
      publishButton.dataset.action = quiz.published ? "unpublish" : "publish";
      publishButton.dataset.quizId = String(quiz.id);

      var removeButton = createTag("button", "button-danger btn-sm", "Remove");
      removeButton.type = "button";
      removeButton.dataset.action = "remove";
      removeButton.dataset.quizId = String(quiz.id);

      infoWrap.appendChild(name);
      infoWrap.appendChild(details);
      actionsWrap.appendChild(manageButton);
      actionsWrap.appendChild(publishButton);
      actionsWrap.appendChild(removeButton);
      listItem.appendChild(infoWrap);
      listItem.appendChild(actionsWrap);
      listElement.appendChild(listItem);
    });
  }

  function renderAdminSubmissions(submissions, bodyElement, emptyElement) {
    bodyElement.innerHTML = "";
    if (!submissions || submissions.length === 0) {
      emptyElement.style.display = "block";
      return;
    }
    emptyElement.style.display = "none";
    submissions.forEach(function (sub) {
      var row = createTag("tr", null);
      row.appendChild(createTag("td", null, sub.studentName || sub.studentEmail || "-"));
      row.appendChild(createTag("td", null, sub.quizTitle || "Quiz"));
      row.appendChild(createTag("td", null, String(sub.score || 0) + "/" + String(sub.total || 0)));
      row.appendChild(createTag("td", null, formatDate(sub.submittedAt)));
      bodyElement.appendChild(row);
    });
  }

  function renderAdminStudents(students, bodyElement, emptyElement, countElement) {
    bodyElement.innerHTML = "";

    if (countElement) {
      countElement.textContent = String((students || []).length);
    }

    if (!students || students.length === 0) {
      emptyElement.style.display = "block";
      return;
    }

    emptyElement.style.display = "none";
    students.forEach(function (student) {
      var row = createTag("tr", null);
      row.appendChild(createTag("td", null, student.name || "Unnamed Student"));
      row.appendChild(createTag("td", null, student.email || "-"));
      row.appendChild(createTag("td", null, formatDate(student.registeredAt)));
      bodyElement.appendChild(row);
    });
  }

  function initAdminDashboard() {
    var form = document.querySelector("[data-admin-quiz-form]");
    var listElement = document.querySelector("[data-admin-quiz-list]");
    var emptyElement = document.querySelector("[data-admin-empty]");
    var submissionsBody = document.querySelector("[data-admin-submissions-body]");
    var submissionsEmpty = document.querySelector("[data-admin-submissions-empty]");
    var clearBtn = document.querySelector("[data-clear-submissions]");
    var studentsBody = document.querySelector("[data-admin-students-body]");
    var studentsEmpty = document.querySelector("[data-admin-students-empty]");
    var studentCount = document.querySelector("[data-student-count]");
    var quizCount = document.querySelector("[data-quiz-count]");
    var submissionCount = document.querySelector("[data-submission-count]");

    var editorSection = document.querySelector("[data-question-editor]");
    var editorQuizTitle = document.querySelector("[data-editor-quiz-title]");
    var editorQuestionCount = document.querySelector("[data-editor-question-count]");
    var questionList = document.querySelector("[data-question-list]");
    var questionEmpty = document.querySelector("[data-question-empty]");
    var questionForm = document.querySelector("[data-question-form]");
    var questionText = document.querySelector("#q-text");
    var questionTypeField = document.querySelector("[data-question-type]");
    var optionsBuilder = document.querySelector("[data-options-builder]");
    var editingQuestionId = document.querySelector("[data-editing-question-id]");
    var questionFormTitle = document.querySelector("[data-question-form-title]");
    var questionSubmitBtn = document.querySelector("[data-question-submit-btn]");
    var cancelEditBtn = document.querySelector("[data-cancel-edit]");
    var closeEditorBtn = document.querySelector("[data-close-editor]");

    var hasAdminUi = !!(
      form ||
      listElement ||
      submissionsBody ||
      studentsBody ||
      quizCount ||
      studentCount ||
      submissionCount ||
      editorSection
    );
    if (!hasAdminUi) return;

    var currentQuizId = null;
    var currentQuestions = [];

    function refreshQuizList() {
      return apiRequest("GET", "/api/quizzes")
        .then(function (quizzes) {
          if (listElement && emptyElement) {
            renderAdminList(quizzes, listElement, emptyElement);
          }
          if (quizCount) {
            quizCount.textContent = String((quizzes || []).length);
          }
          return quizzes || [];
        })
        .catch(function () {
          console.error("Failed to load quizzes from server.");
          return [];
        });
    }

    function refreshSubmissions() {
      if (!submissionsBody || !submissionsEmpty) return;
      apiRequest("GET", "/api/submissions")
        .then(function (submissions) {
          renderAdminSubmissions(submissions, submissionsBody, submissionsEmpty);
          if (submissionCount) {
            submissionCount.textContent = String((submissions || []).length);
          }
        })
        .catch(function () { console.error("Failed to load submissions from server."); });
    }

    function refreshStudents() {
      if (!studentsBody || !studentsEmpty) return;
      apiRequest("GET", "/api/auth/students")
        .then(function (students) {
          renderAdminStudents(students, studentsBody, studentsEmpty, studentCount);
        })
        .catch(function () { console.error("Failed to load registered students from server."); });
    }

    function currentQuestionType() {
      if (!questionTypeField) return "SINGLE";
      return questionTypeField.value === "MULTIPLE" ? "MULTIPLE" : "SINGLE";
    }

    function createOptionRow(value, checked, questionType, index) {
      var row = createTag("div", "option-row");
      row.dataset.optionRow = "";

      var textInput = createTag("input", "option-input");
      textInput.type = "text";
      textInput.placeholder = "Option text";
      textInput.value = value || "";
      textInput.dataset.optionText = "";

      var correctLabel = createTag("label", "option-correct-wrap", "Correct");
      var correctRadio = createTag("input", "option-correct");
      var type = questionType === "MULTIPLE" ? "checkbox" : "radio";
      correctRadio.type = type;
      correctRadio.name = "correct-option";
      correctRadio.checked = !!checked;
      correctRadio.dataset.optionCorrect = "";
      correctRadio.ariaLabel = "Mark option " + String(index + 1) + " as correct";
      correctLabel.prepend(correctRadio);

      row.appendChild(textInput);
      row.appendChild(correctLabel);
      return row;
    }

    function renderFixedOptionRows(optionSeeds, questionType) {
      if (!optionsBuilder) return;
      var seeds = optionSeeds || [];
      optionsBuilder.innerHTML = "";
      for (var i = 0; i < 5; i++) {
        var seed = seeds[i] || { text: "", correct: false };
        optionsBuilder.appendChild(createOptionRow(seed.text || "", !!seed.correct, questionType, i));
      }
    }

    function resetQuestionForm() {
      if (!questionForm || !optionsBuilder) return;
      questionForm.reset();
      if (editingQuestionId) editingQuestionId.value = "";
      if (questionTypeField) questionTypeField.value = "SINGLE";
      renderFixedOptionRows([
        { text: "", correct: true },
        { text: "", correct: false },
        { text: "", correct: false },
        { text: "", correct: false },
        { text: "", correct: false }
      ], "SINGLE");
      if (questionFormTitle) questionFormTitle.textContent = "Add a Question";
      if (questionSubmitBtn) questionSubmitBtn.textContent = "Add Question";
      if (cancelEditBtn) cancelEditBtn.style.display = "none";
    }

    function readQuestionPayload() {
      if (!questionText || !optionsBuilder) return null;
      var questionType = currentQuestionType();

      var text = String(questionText.value || "").trim();
      if (!text) {
        alert("Question text is required.");
        return null;
      }

      var rows = Array.prototype.slice.call(optionsBuilder.querySelectorAll("[data-option-row]"));
      if (rows.length !== 5) {
        alert("Exactly five options are required.");
        return null;
      }

      var options = [];
      rows.forEach(function (row, index) {
        var optionTextInput = row.querySelector("[data-option-text]");
        var optionCorrectInput = row.querySelector("[data-option-correct]");
        var optionText = String(optionTextInput ? optionTextInput.value : "").trim();
        options.push({
          text: optionText,
          correct: !!(optionCorrectInput && optionCorrectInput.checked),
          optionOrder: index + 1
        });
      });

      if (options.some(function (o) { return !o.text; })) {
        alert("All option fields are required.");
        return null;
      }

      var correctCount = options.filter(function (o) { return o.correct; }).length;
      if (questionType === "SINGLE" && correctCount !== 1) {
        alert("Single-answer MCQ must have exactly one correct option.");
        return null;
      }
      if (questionType === "MULTIPLE" && correctCount < 2) {
        alert("Multiple-answer MCQ must have at least two correct options.");
        return null;
      }

      return {
        text: text,
        questionType: questionType,
        options: options
      };
    }

    function renderQuestionList() {
      if (!questionList || !questionEmpty) return;

      questionList.innerHTML = "";
      if (editorQuestionCount) {
        editorQuestionCount.textContent = currentQuestions.length + " question" + (currentQuestions.length === 1 ? "" : "s");
      }

      if (!currentQuestions || currentQuestions.length === 0) {
        questionEmpty.style.display = "block";
        return;
      }
      questionEmpty.style.display = "none";

      currentQuestions.forEach(function (question, index) {
        var item = createTag("li", "question-item");
        var typeLabel = (question.questionType === "MULTIPLE" ? "Multiple-answer" : "Single-answer");

        var heading = createTag("p", "question-item-title", "Q" + (index + 1) + ". " + question.text + " [" + typeLabel + "]");
        item.appendChild(heading);

        var options = createTag("ul", "question-item-options");
        (question.options || []).forEach(function (option) {
          var label = option.text + (option.correct ? " (Correct)" : "");
          options.appendChild(createTag("li", null, label));
        });
        item.appendChild(options);

        var actions = createTag("div", "question-item-actions");
        var editBtn = createTag("button", "btn-outline btn-xs", "Edit");
        editBtn.type = "button";
        editBtn.dataset.questionAction = "edit";
        editBtn.dataset.questionId = String(question.id);

        var deleteBtn = createTag("button", "button-danger btn-xs", "Delete");
        deleteBtn.type = "button";
        deleteBtn.dataset.questionAction = "delete";
        deleteBtn.dataset.questionId = String(question.id);

        actions.appendChild(editBtn);
        actions.appendChild(deleteBtn);
        item.appendChild(actions);

        questionList.appendChild(item);
      });
    }

    function loadQuestionsForQuiz(quizId) {
      return apiRequest("GET", "/api/quizzes/" + quizId + "/questions")
        .then(function (questions) {
          currentQuestions = questions || [];
          renderQuestionList();
        });
    }

    function openEditor(quizId) {
      Promise.all([
        apiRequest("GET", "/api/quizzes/" + quizId),
        apiRequest("GET", "/api/quizzes/" + quizId + "/questions")
      ])
        .then(function (results) {
          var quiz = results[0];
          currentQuizId = quiz.id;
          currentQuestions = results[1] || [];

          if (editorQuizTitle) editorQuizTitle.textContent = quiz.title;
          if (editorSection) editorSection.style.display = "block";

          renderQuestionList();
          resetQuestionForm();
          if (editorSection) editorSection.scrollIntoView({ behavior: "smooth", block: "start" });
        })
        .catch(function () {
          alert("Failed to open question editor for this quiz.");
        });
    }

    if (clearBtn && submissionsBody && submissionsEmpty) {
      clearBtn.addEventListener("click", function () {
        apiRequest("DELETE", "/api/submissions")
          .then(function () {
            renderAdminSubmissions([], submissionsBody, submissionsEmpty);
            if (submissionCount) {
              submissionCount.textContent = "0";
            }
          })
          .catch(function () { alert("Failed to clear submissions."); });
      });
    }

    if (form) {
      var validationFields = ["title", "module", "examType", "minutes", "totalMarks"];
      var errorElements = {};
      var submitButton = form.querySelector("[data-add-quiz-submit]");
      var clearButton = form.querySelector("[data-add-quiz-clear]");
      var defaultSubmitText = submitButton ? String(submitButton.textContent || "Add Quiz") : "Add Quiz";

      Array.prototype.slice.call(form.querySelectorAll("[data-field-error]")).forEach(function (errorNode) {
        var key = errorNode.getAttribute("data-field-error");
        if (key) {
          errorElements[key] = errorNode;
        }
      });

      function setFieldError(fieldName, message) {
        var control = form.elements[fieldName];
        var errorNode = errorElements[fieldName];
        if (control && control.classList) {
          control.classList.toggle("is-invalid", !!message);
        }
        if (errorNode) {
          errorNode.textContent = message || "";
          errorNode.style.display = message ? "block" : "none";
        }
      }

      function validateField(fieldName) {
        var control = form.elements[fieldName];
        var rawValue = control ? String(control.value || "").trim() : "";
        var message = "";

        if (fieldName === "title" && !rawValue) {
          message = "Quiz title is required.";
        } else if (fieldName === "module" && !rawValue) {
          message = "Please select a module.";
        } else if (fieldName === "examType" && !rawValue) {
          message = "Please select an exam type.";
        } else if (fieldName === "minutes") {
          var minutes = parseInt(rawValue, 10);
          if (!rawValue || isNaN(minutes) || minutes <= 0) {
            message = "Duration must be greater than 0.";
          }
        } else if (fieldName === "totalMarks") {
          var total = parseInt(rawValue, 10);
          if (!rawValue || isNaN(total) || total <= 0) {
            message = "Total marks must be greater than 0.";
          }
        }

        setFieldError(fieldName, message);
        return !message;
      }

      function validateForm() {
        var firstInvalidControl = null;
        var allValid = true;

        validationFields.forEach(function (fieldName) {
          var valid = validateField(fieldName);
          if (!valid) {
            allValid = false;
            if (!firstInvalidControl && form.elements[fieldName]) {
              firstInvalidControl = form.elements[fieldName];
            }
          }
        });

        if (!allValid && firstInvalidControl && typeof firstInvalidControl.focus === "function") {
          firstInvalidControl.focus();
        }
        return allValid;
      }

      function clearValidationErrors() {
        validationFields.forEach(function (fieldName) {
          setFieldError(fieldName, "");
        });
      }

      function setSubmittingState(submitting) {
        if (submitButton) {
          submitButton.disabled = submitting;
          submitButton.classList.toggle("is-loading", submitting);
          submitButton.textContent = submitting ? "Adding Quiz..." : defaultSubmitText;
          submitButton.setAttribute("aria-busy", submitting ? "true" : "false");
        }
        if (clearButton) {
          clearButton.disabled = submitting;
        }
      }

      validationFields.forEach(function (fieldName) {
        var control = form.elements[fieldName];
        if (!control) return;
        var evt = control.tagName === "SELECT" ? "change" : "input";
        control.addEventListener(evt, function () {
          validateField(fieldName);
        });
        control.addEventListener("blur", function () {
          validateField(fieldName);
        });
      });

      if (clearButton) {
        clearButton.addEventListener("click", function () {
          form.reset();
          clearValidationErrors();
        });
      }

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!validateForm()) {
          return;
        }

        setSubmittingState(true);
        var formData = new FormData(form);
        var quizData = {
          title: String(formData.get("title") || "").trim(),
          module: String(formData.get("module") || "").trim(),
          targetFaculty: String(formData.get("targetFaculty") || "ALL").trim().toUpperCase(),
          examType: String(formData.get("examType") || "").trim(),
          totalMarks: parseInt(formData.get("totalMarks"), 10) || 100,
          questions: 0,
          minutes: parseInt(formData.get("minutes"), 10) || 0,
          scheduledDate: String(formData.get("scheduledDate") || "").trim(),
          url: ""
        };
        apiRequest("POST", "/api/quizzes", quizData)
          .then(function () { return refreshQuizList(); })
          .then(function () {
            form.reset();
            clearValidationErrors();
            showToast("Quiz added successfully.", "success");
          })
          .catch(function () {
            showToast("Failed to add quiz. Are you logged in as admin?", "error");
          })
          .finally(function () {
            setSubmittingState(false);
          });
      });
    }

    if (listElement) {
      listElement.addEventListener("click", function (event) {
        var target = event.target;
        if (!(target instanceof HTMLElement)) return;
        var button = target.closest("button");
        if (!button) return;

        var id = button.dataset.quizId;
        var action = button.dataset.action;
        if (!id || !action) return;

        if (action === "manage") {
          openEditor(id);
          return;
        }

        if (action === "publish" || action === "unpublish") {
          var endpoint = action === "publish" ? "/publish" : "/unpublish";
          apiRequest("PUT", "/api/quizzes/" + id + endpoint)
            .then(function () { return refreshQuizList(); })
            .catch(function () { alert("Failed to update quiz publish status."); });
          return;
        }

        if (action === "remove") {
          apiRequest("DELETE", "/api/quizzes/" + id)
            .then(function () { return refreshQuizList(); })
            .then(function () {
              if (String(currentQuizId || "") === String(id) && editorSection) {
                editorSection.style.display = "none";
                currentQuizId = null;
                currentQuestions = [];
              }
            })
            .catch(function () { alert("Failed to remove quiz."); });
        }
      });
    }

    if (questionTypeField && optionsBuilder) {
      questionTypeField.addEventListener("change", function () {
        var rows = Array.prototype.slice.call(optionsBuilder.querySelectorAll("[data-option-row]"));
        var seeds = rows.map(function (row) {
          var optionTextInput = row.querySelector("[data-option-text]");
          var optionCorrectInput = row.querySelector("[data-option-correct]");
          return {
            text: String(optionTextInput ? optionTextInput.value : ""),
            correct: !!(optionCorrectInput && optionCorrectInput.checked)
          };
        });

        if (currentQuestionType() === "SINGLE") {
          var firstCheckedSeen = false;
          seeds = seeds.map(function (seed) {
            if (seed.correct && !firstCheckedSeen) {
              firstCheckedSeen = true;
              return seed;
            }
            if (seed.correct && firstCheckedSeen) {
              return { text: seed.text, correct: false };
            }
            return seed;
          });
          if (!firstCheckedSeen && seeds.length > 0) {
            seeds[0].correct = true;
          }
        }

        renderFixedOptionRows(seeds, currentQuestionType());
      });
    }

    if (questionList) {
      questionList.addEventListener("click", function (event) {
        var target = event.target;
        if (!(target instanceof HTMLElement)) return;
        var button = target.closest("button");
        if (!button) return;

        var questionId = button.dataset.questionId;
        var action = button.dataset.questionAction;
        if (!questionId || !action || !currentQuizId) return;

        var selected = currentQuestions.find(function (q) {
          return String(q.id) === String(questionId);
        });

        if (action === "edit") {
          if (!selected || !optionsBuilder || !questionText) return;
          var selectedType = selected.questionType === "MULTIPLE" ? "MULTIPLE" : "SINGLE";
          if (editingQuestionId) editingQuestionId.value = String(selected.id);
          if (questionTypeField) questionTypeField.value = selectedType;
          questionText.value = selected.text || "";
          renderFixedOptionRows(selected.options || [], selectedType);
          if (questionFormTitle) questionFormTitle.textContent = "Edit Question";
          if (questionSubmitBtn) questionSubmitBtn.textContent = "Update Question";
          if (cancelEditBtn) cancelEditBtn.style.display = "inline-block";
          return;
        }

        if (action === "delete") {
          if (!window.confirm("Delete this question?")) return;
          apiRequest("DELETE", "/api/quizzes/" + currentQuizId + "/questions/" + questionId)
            .then(function () { return loadQuestionsForQuiz(currentQuizId); })
            .then(function () { return refreshQuizList(); })
            .then(function () { resetQuestionForm(); })
            .catch(function () { alert("Failed to delete question."); });
        }
      });
    }

    if (questionForm) {
      questionForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!currentQuizId) {
          alert("Select a quiz first.");
          return;
        }

        var payload = readQuestionPayload();
        if (!payload) return;

        var qId = editingQuestionId ? editingQuestionId.value : "";
        var method = qId ? "PUT" : "POST";
        var path = "/api/quizzes/" + currentQuizId + "/questions" + (qId ? "/" + qId : "");

        apiRequest(method, path, payload)
          .then(function () { return loadQuestionsForQuiz(currentQuizId); })
          .then(function () { return refreshQuizList(); })
          .then(function () { resetQuestionForm(); })
          .catch(function () {
            alert("Failed to save question. Ensure all fields are valid and one option is correct.");
          });
      });
    }

    if (cancelEditBtn) {
      cancelEditBtn.addEventListener("click", resetQuestionForm);
    }

    if (closeEditorBtn && editorSection) {
      closeEditorBtn.addEventListener("click", function () {
        editorSection.style.display = "none";
        currentQuizId = null;
        currentQuestions = [];
      });
    }

    refreshQuizList();
    refreshSubmissions();
    refreshStudents();
    resetQuestionForm();
  }

  function buildQuizCard(quiz) {
    var card = createTag("article", "quiz-card");
    var moduleName = quiz.module || quiz.category || "General";
    var targetFaculty = quiz.targetFaculty || "ALL";
    var examType = quiz.examType || "General";
    var totalMarks = quiz.totalMarks || 100;
    var tag = createTag("p", "quiz-tag", moduleName);
    var title = createTag("h3", null, quiz.title);
    var meta = createTag("p", null, "For: " + targetFaculty + " | " + examType + " | " + totalMarks + " marks | " + quiz.questions + " questions | " + quiz.minutes + " min");
    var action = createTag("a", "quiz-action", "Start Quiz");
    action.href = quizPlayHref(quiz);

    card.appendChild(tag);
    card.appendChild(title);
    card.appendChild(meta);
    card.appendChild(action);
    return card;
  }

  function initStudentDashboard() {
    var sideNav = document.querySelector("[data-browse-side-nav]");
    var sideNavLoading = document.querySelector("[data-side-nav-loading]");
    var grid = document.querySelector("[data-quiz-browse-grid]");
    var loadingEl = document.querySelector("[data-quiz-loading]");
    var searchInput = document.querySelector("[data-quiz-search]");
    var filtersEl = document.querySelector("[data-quiz-filters]");
    var countEl = document.querySelector("[data-quiz-count]");
    var attemptedEl = document.querySelector("[data-attempted-quizzes]");
    var averageEl = document.querySelector("[data-average-score]");

    if (!grid) return;

    var allQuizzes = [];
    var activeCategory = "All";

    function getFiltered() {
      var term = searchInput ? searchInput.value.trim().toLowerCase() : "";
      return allQuizzes.filter(function (q) {
        var moduleName = q.module || q.category || "General";
        var examType = q.examType || "General";
        var matchCat = activeCategory === "All" || moduleName === activeCategory;
        var matchSearch = !term ||
          q.title.toLowerCase().includes(term) ||
          moduleName.toLowerCase().includes(term) ||
          examType.toLowerCase().includes(term);
        return matchCat && matchSearch;
      });
    }

    function renderGrid() {
      grid.innerHTML = "";
      var filtered = getFiltered();
      if (filtered.length === 0) {
        var empty = createTag("p", "quiz-empty", allQuizzes.length === 0
          ? "No quizzes are currently available for your faculty."
          : "No quizzes match your search.");
        grid.appendChild(empty);
      } else {
        filtered.forEach(function (q) {
          grid.appendChild(buildQuizCard(q));
        });
      }
    }

    function renderFilters(categories) {
      if (!filtersEl) return;
      filtersEl.innerHTML = "";
      ["All"].concat(categories).forEach(function (cat) {
        var btn = createTag("button", "quiz-filter-chip", cat);
        if (cat === activeCategory) btn.classList.add("active");
        btn.addEventListener("click", function () {
          activeCategory = cat;
          filtersEl.querySelectorAll(".quiz-filter-chip")
            .forEach(function (b) { b.classList.remove("active"); });
          btn.classList.add("active");
          renderGrid();
        });
        filtersEl.appendChild(btn);
      });
    }

    function renderSideNav(quizzes) {
      if (!sideNav) return;
      if (sideNavLoading) sideNavLoading.remove();
      sideNav.innerHTML = "";
      if (quizzes.length === 0) {
        sideNav.appendChild(createTag("p", "admin-empty", "No quizzes yet."));
        return;
      }
      quizzes.forEach(function (q) {
        var link = createTag("a", null, q.title);
        link.href = quizPlayHref(q);
        sideNav.appendChild(link);
      });
    }

    function renderStudentStats(submissions) {
      var studentSubs = submissions || [];

      if (attemptedEl) {
        attemptedEl.textContent = String(studentSubs.length);
      }

      if (averageEl) {
        var totalScored = 0;
        var totalPossible = 0;
        studentSubs.forEach(function (sub) {
          totalScored += Number(sub.score || 0);
          totalPossible += Number(sub.total || 0);
        });
        var average = totalPossible > 0 ? Math.round((totalScored / totalPossible) * 100) : 0;
        averageEl.textContent = String(average) + "%";
      }
    }

    Promise.all([
      apiRequest("GET", "/api/quizzes/published/me"),
      apiRequest("GET", "/api/submissions/me")
    ])
      .then(function (results) {
        allQuizzes = results[0] || [];
        var mySubmissions = results[1] || [];

        if (loadingEl) loadingEl.remove();

        if (countEl) {
          countEl.textContent = allQuizzes.length + " quiz" + (allQuizzes.length !== 1 ? "zes" : "");
        }

        var categories = allQuizzes
          .map(function (q) { return q.module || q.category || "General"; })
          .filter(function (c, i, arr) { return c && arr.indexOf(c) === i; })
          .sort();

        renderFilters(categories);
        renderGrid();
        renderSideNav(allQuizzes);
        renderStudentStats(mySubmissions);
      })
      .catch(function () {
        if (loadingEl) loadingEl.textContent = "Failed to load quizzes.";
        console.error("Failed to load quizzes from server.");
      });

    if (searchInput) {
      searchInput.addEventListener("input", renderGrid);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initAdminDashboard();
    initStudentDashboard();
  });
})();
