    const agendaStorage = window.__KEMAL_AGENDA_DEVICE_STORAGE__ || localStorage;
    const STORE_KEY = "kemalOgretmenAjandasi.v1";
    const ATTENDANCE_DISPLAY_KEY = `${STORE_KEY}.attendance-display`;
    const LESSON_PLANNER_STORE_KEY = "ogretmen_plan_v2";
    const CLOUD_SYNC_TABLE = "teacher_agenda_states";
    const CLOUD_SYNC_MAX_BYTES = 6 * 1024 * 1024;
    const CLOUD_SYNC_DEBOUNCE_MS = 2200;
    const FORM_AUTOSAVE_MS = 700;
    const CLOUD_BACKUP_STORE = "snapshots";
    const SYSTEM_LOGO_SRC = "assets/kemal-kocar-logo-2025.png";
    const AVERAGE_RANKING = "__trial_average__";
    const examCategories = { general: "Genel deneme", individual: "Bireysel deneme", bilsem: "BİLSEM denemesi", subject: "Ders bazlı değerlendirme", other: "Diğer sınavlar" };
    const bookAssessmentType = 'Kitap değerlendirmesi';
    const bookSubject = 'Okuduğunu anlama';
    let bookDraft = null;
    let agendaMenu = null;
    let weatherRequest = 0;
    let weatherUpdatedAt = 0;
    let lastDashboardDay = '';
    const taskTypes = { prep: "Ders hazırlığı", homework: "Ödev", meeting: "Veli görüşmesi", admin: "Okul işleri", other: "Diğer" };
    const attendanceStatuses = { present: "Geldi", absent: "Gelmedi", excused: "İzinli", sick: "Hasta", late: "Geç" };
    const attendanceLayouts = ["photos", "cards", "list"];
    const weeklyPlanDays = [
      { value: 1, label: "Pazartesi", short: "Pzt" },
      { value: 2, label: "Salı", short: "Sal" },
      { value: 3, label: "Çarşamba", short: "Çar" },
      { value: 4, label: "Perşembe", short: "Per" },
      { value: 5, label: "Cuma", short: "Cum" }
    ];
    const weeklyPlanDayPalettes = [
      { accent: "#2f7187", soft: "#e5f2f6" },
      { accent: "#4d8567", soft: "#e8f4ec" },
      { accent: "#b37b2b", soft: "#fff2d8" },
      { accent: "#80639b", soft: "#f0e9f6" },
      { accent: "#b95f69", soft: "#fae8eb" }
    ];
    const weeklyPlanDefaultTimes = ["08.30-09.10", "09.25-10.05", "10.15-10.55", "11.05-11.45", "12.40-13.20", "13.30-14.10", "14.20-15.00", "15.10-15.50", "16.00-16.40", "16.50-17.30"];
    const attendanceCollator = new Intl.Collator("tr", { numeric: true, sensitivity: "base" });
    const today = () => dateKey(new Date());
    const uid = (prefix) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    const pageMeta = {
      dashboardView: ["Bugün", ""],
      trackingView: ["Sınıf Takibi", "Görevler ve günlük yoklama"],
      studentsView: ["Öğrenciler", "Öğrenci profilleri, veli bilgileri, sağlık durumu ve özel notlar."],
      examsView: ["Sınavlar", "Excel dosyalarından deneme, test ve sınav sonuçlarını içe aktarın."],
      scheduleView: ["Ders Programı", "Ders programı ve haftalık planlama sisteminizi ajanda içinde kullanın."],
      weeklyPlanView: ["Haftalık Plan", "Ders, etkinlik, kitap ve ödev akışını velilerle paylaşılabilir tek sayfalık bir planda hazırlayın."],
      calendarView: ["Akademik Takvim", "Doğum günleri, MEB takvimi, önemli günler ve hatırlatıcılarla günlük planlama yapın."],
      reportsView: ["Analiz ve Karneler", "Sınıf başarısı, sınav karşılaştırmaları ve öğrenci karneleri"],
      backupView: ["Yedek", "Tüm ajanda verinizi güvenle dışa aktarın veya geri yükleyin."]
    };

    let state = loadState(true);
    const agendaAccess = { started: false, closed: false, userId: "", marker: null };
    const volatileRecovery = new Map();
    let editingStudentId = null;
    let pendingImport = null;
    let examColumnDraft = null;
    let examImportVersion = 0;
    let pendingStudentImport = null;
    let studentRosterWorkbook = null;
    let studentImportVersion = 0;
    let editingManualExamId = null;
    let manualDraft = {};
    let manualDraftClassId = null;
    let manualDraftDirty = false;
    let manualAnswerDraft = null;
    let manualOpticalStage = 'key';
    let calendarDraftId = null;
    let taskDraft = null;
    let trackingTab = "tasks";
    let attendanceLayout = "photos";
    const studentEntryIds = { notes: null, meetings: null };
    const pendingFormSaves = new Map();
    let localSaveError = "";
    let failedAgendaBackup = null;
    let failedPlannerBackup = null;
    let studentPhotoProcessing = false;
    let teacherPhotoProcessing = false;
    let cropState = null;
    let calendarCursor = new Date();
    let selectedCalendarDate = today();
    let calendarViewMode = 'week';
    let openedLinkedStudent = '';
    let holidayPlannerCache = { raw: undefined, planner: { tatiller: [] }, years: new Set() };
    let activeBirthdayPopups = [];
    let clockTimer = null;
    let weeklyPlanCursor = calendarMondayKey(new Date());
    let weeklyPlanDayFocus = "all";
    let activeWeeklyPlanTab = "edit";
    let reportTopicDraft = null;
    let reportExportInProgress = false;
    const selectedStudentIds = new Set();
    const cloudSync = {
      ready: false,
      enabled: false,
      mode: "local",
      status: "Yerel mod",
      detail: "Giriş yapılmazsa veriler bu tarayıcıda kalır.",
      userId: "",
      client: null,
      timer: 0,
      saving: false,
      loading: false,
      saveAgain: false,
      applyingRemote: false,
      lastSavedAt: "",
      lastLoadedAt: "",
      lastError: "",
      pending: false,
      retryCount: 0,
      rowVersion: null,
      rowChecked: false
    };

    const els = {};

    document.addEventListener("DOMContentLoaded", () => {
      bindElements();
      window.KemalAgendaSession = { isActive: () => agendaAccess.started && agendaSessionCurrent() };
      window.addEventListener('kemal-agenda-session-ending', lockAgendaSession);
      window.addEventListener('storage', event => {
        if (event.key === 'kemal.agenda.session-ended.v1' && event.newValue !== agendaAccess.marker) lockAgendaSession();
      });
      window.addEventListener('pagehide', () => {
        document.querySelector('.app')?.setAttribute('hidden', '');
      });
      window.addEventListener('pageshow', async event => {
        if (!event.persisted || !agendaAccess.started || agendaAccess.closed) return;
        try {
          const auth = await window.kemalUserAuth.refresh();
          if (auth?.user?.id !== agendaAccess.userId || !activeTeacher(auth) || !agendaSessionCurrent()) lockAgendaSession();
          else document.querySelector('.app')?.removeAttribute('hidden');
        } catch { lockAgendaSession(); }
      });
      initCloudSync();
      window.KemalAgendaFamily?.mount({
        context: () => ({ client: cloudSync.client, userId: cloudSync.userId, revision: cloudSync.rowVersion,
          classId: state.activeClassId, className: activeClass()?.name || 'Sınıfım',
          students: activeStudents().map(s => ({id:s.id,name:fullName(s),schoolNo:s.schoolNo})),
          exams: [...activeExams(), ...activeBookAssessments()].map(e => ({id:e.id,name:e.name,date:e.date,book:isBookAssessment(e)})),
          selectedStudent: els.reportStudent.value,
          selectedExams: selectedExamsForFamily() }),
        save: async () => {
          flushFormSaves();
          if (localSaveError || pendingFormSaves.size || !cloudSync.ready || !cloudSync.rowChecked) return false;
          return saveCloudNow();
        }
      });
      setInterval(checkDueReminders, 60000);
    });

    function activeTeacher(auth) {
      return auth?.user?.id && auth.profile?.role === 'teacher' && auth.profile.active !== false &&
        (!auth.profile.approval_status || auth.profile.approval_status === 'active');
    }

    function agendaSessionCurrent() {
      return !agendaAccess.closed && (!agendaAccess.started ||
        agendaStorage.getItem('kemal.agenda.session-ended.v1') === agendaAccess.marker);
    }

    function showAgendaGate(message) {
      document.querySelector('.app')?.setAttribute('hidden', '');
      const gate = document.getElementById('agendaAccessGate');
      if (gate) { gate.hidden = false; gate.querySelector('[data-agenda-access-message]').textContent = message; }
    }

    function lockAgendaSession() {
      if (agendaAccess.closed) return;
      agendaAccess.closed = true;
      for (const { timer } of pendingFormSaves.values()) clearTimeout(timer);
      pendingFormSaves.clear(); clearTimeout(cloudSync.timer); clearInterval(clockTimer);
      cloudSync.pending = false; cloudSync.ready = false; cloudSync.enabled = false;
      cloudSync.userId = ''; cloudSync.client = null; cloudSync.saveAgain = false;
      state = loadState(true); manualDraft = {}; manualAnswerDraft = null; manualDraftDirty = false;
      volatileRecovery.clear();
      pendingImport = null; pendingStudentImport = null; studentRosterWorkbook = null;
      failedAgendaBackup = null; failedPlannerBackup = null; reportTopicDraft = null; taskDraft = null;
      bookDraft = null;
      editingStudentId = null; cropState = null; selectedStudentIds.clear();
      if (els.lessonPlannerFrame) { els.lessonPlannerFrame.removeAttribute('srcdoc'); els.lessonPlannerFrame.src = 'about:blank'; }
      document.querySelectorAll('dialog').forEach(dialog => { dialog.close?.(); dialog.remove(); });
      document.querySelector('.app')?.replaceChildren();
      showAgendaGate('Oturum kapandı veya hesap değişti. Ajandanızı açmak için yeniden giriş yapın.');
    }

    async function startAgendaSession(user) {
      if (agendaAccess.closed) return false;
      if (agendaAccess.started) {
        if (agendaAccess.userId !== user.id || !agendaSessionCurrent()) { lockAgendaSession(); return false; }
        return true;
      }
      const owner = agendaStorage.getItem(`${STORE_KEY}.owner`) || agendaStorage.getItem('kemal.mobile.agenda.owner');
      const hasStored = agendaStorage.getItem(STORE_KEY) || agendaStorage.getItem(LESSON_PLANNER_STORE_KEY);
      // Legacy data is never shown merely because a teacher signs in. Only an
      // owned copy or an exact match to this account's cloud record is eligible.
      if (hasStored && owner !== user.id) {
        if (owner) { showAgendaGate('Bu cihazdaki eski ajanda başka hesaba ait. O hesaptan güvenli çıkış yapılmadan bu kayıt açılamaz.'); return false; }
        state = loadState();
        const row = await fetchCloudRow();
        if (agendaAccess.closed || cloudSync.userId !== user.id) return false;
        if (!row || !cloudSnapshotMatches(row)) {
          state = loadState(true);
          showAgendaGate('Eski yerel ajandanın bu hesaba ait olduğu doğrulanamadı. Kayıtlar silinmedi; güvenli aktarım için önce sahipliğinin doğrulanması gerekiyor.');
          return false;
        }
      } else state = loadState();
      if (agendaAccess.closed || cloudSync.userId !== user.id) return false;
      agendaAccess.started = true; agendaAccess.userId = user.id;
      agendaAccess.marker = agendaStorage.getItem('kemal.agenda.session-ended.v1');
      agendaStorage.setItem(`${STORE_KEY}.owner`, user.id);
      bindEvents(); ensureInitialClass(); compactStoredPhotos(); renderAll();
      window.kemalUserAuth.registerSignOutGuard?.(async () => {
        if (agendaAccess.closed) return true;
        flushFormSaves();
        if (cloudSync.pending && cloudSync.ready) await saveCloudNow();
        if (pendingFormSaves.size || manualDraftDirty || localSaveError || failedPlannerBackup || studentPhotoProcessing || teacherPhotoProcessing) {
          return confirm('Kaydedilmemiş ajanda değişiklikleri var. Çıkışta bu cihazdaki kopyalar silinecek. Önce JSON yedeğini indirmek için Vazgeç seçin. Yine de çıkış yapılsın mı?');
        }
        return true;
      });
      const gate = document.getElementById('agendaAccessGate'); if (gate) gate.hidden = true;
      document.querySelector('.app')?.removeAttribute('hidden');
      const frame = els.lessonPlannerFrame;
      if (frame?.dataset.plannerSrc && !frame.hasAttribute('srcdoc')) frame.src = frame.dataset.plannerSrc;
      window.dispatchEvent(new Event('kemal-agenda-unlocked'));
      return true;
    }

    function bindElements() {
      ['newCalendarNoteBtn','calendarComposer','selectedDayTitle','calendarSelectedCount'].forEach(id=>{els[id]=document.getElementById(id);});
      ['mappingClass', 'mappingSchool', 'mappingProvince'].forEach(id => { els[id] = document.getElementById(id); });
      ['manualExamCategory','examImportCategory','examCategoryFilter','manualEntryMode','manualPenaltyRule','manualAnswerEntry','manualSubjectPreset','addManualSubject']
        .forEach(id => { els[id] = document.getElementById(id); });
      ['newOpticalExamBtn','openManualExamBtn','manualExamHeading','manualOpticalSteps','manualOpticalKeyBtn','manualOpticalStudentsBtn','manualExamSettings','manualStudentField']
        .forEach(id => { els[id] = document.getElementById(id); });
      renderExamCategoryOptions();
      ["reportTopicBtn", "reportTopicDialog", "reportTopicForm", "closeReportTopics", "reportTopicStudent",
        "reportTopicExam", "reportTopicSubject", "reportTopicTotals", "reportTopicRows", "addReportTopic", "reportTopicError"
      ].forEach(id => { els[id] = document.getElementById(id); });
      [
        "activeClassSelect", "pageTitle", "pageSubtitle", "statsGrid", "teacherName", "schoolName",
        "className", "classYear", "newClassName", "saveSettingsBtn", "addClassBtn", "deleteClassBtn", "renameClassBtn",
        "classListPanel", "topClockTime", "topClockDate", "cloudSyncBadge", "cloudSyncStatus",
        "cloudSyncDetail", "cloudBackupStatus", "cloudSaveNowBtn", "cloudLoadNowBtn",
        "cloudSaveNowBtnBackup", "cloudLoadNowBtnBackup", "studentSearch", "studentGrid",
        "addStudentBtn", "studentDialog", "studentDialogTitle", "closeStudentDialogBtn", "cancelStudentBtn",
        "saveStudentBtn", "deleteStudentBtn", "studentPhoto", "photoPreview", "studentPhotoFit",
        "studentPhotoX", "studentPhotoY", "centerStudentPhotoBtn", "studentNo", "studentBirth",
        "studentFirstName", "studentLastName", "studentAddress", "motherName", "motherJob", "motherPhone",
        "fatherName", "fatherJob", "fatherPhone", "motherStatus", "fatherStatus", "parentsMaritalStatus",
        "custodyInfo", "backupContactName", "backupContactPhone", "backupContactRelation", "siblingCount",
        "schoolTransport", "homeOwnership", "householdSize", "studyRoomStatus", "studentAchievements",
        "specialPrograms", "healthStatus", "noteDate", "noteText", "addNoteBtn",
        "noteList", "meetingDate", "meetingType", "meetingText", "addMeetingBtn", "meetingList",
        "studentAcademic", "examName", "examImportType", "examDate", "excelFile", "examImportSheet", "importExamBtn", "uploadExamBtn", "importSummary", "downloadExamTemplateBtn", "mapExamColumnsBtn", "examColumnMapping", "mappingHeaderRow", "mappingName", "mappingSchoolNo", "mappingSurname", "mappingSubjects", "addMappingSubjectBtn", "applyExamMappingBtn", "mappingSample", "downloadAnalysisExcelBtn",
        "studentImportPanel", "studentImportClass", "studentRosterFile", "studentImportSheet",
        "previewStudentImportBtn", "downloadStudentTemplateBtn", "exportStudentRosterBtn", "studentImportSummary", "studentImportPreview", "confirmStudentImportBtn",
        "examList", "reportStudent", "reportExam", "subjectPicker", "refreshReportBtn", "reportCard", "analysisOverview", "analysisClassLabel", "classAnalysisOptions", "analysisTarget", "analysisStudentNames",
        "downloadPdfBtn", "downloadPngBtn", "downloadJpegBtn", "shareWhatsappBtn", "exportBackupBtn", "backupFile",
        "importBackupBtn", "clearAllBtn", "recentAcademic", "quickAddClassBtn", "importReviewDialog",
        "importReviewBody", "closeImportReviewBtn", "cancelImportReviewBtn", "confirmImportReviewBtn",
        "allowNewStudents", "manualExamName", "manualExamDate", "manualSubjects", "prepareManualExamBtn",
        "saveManualExamBtn", "manualExamEntry", "examScope", "showRankings", "examWrongPenalty",
        "examSubjectPoints", "examMaxScore", "manualExamScope", "manualShowRankings", "manualWrongPenalty",
        "manualSubjectPoints", "manualMaxScore", "manualExamType", "manualClass", "manualStudent",
        "cancelManualExamBtn", "manualExamStatus", "reportExamPicker", "teacherPhoto", "teacherPhotoPreview", "heroTeacherPhoto", "heroGreeting",
        "heroClassBadge", "heroTodayLine", "dashboardWeek", "dashboardTasks", "dashboardTaskCount", "dashboardAttendance",
        "dashboardTodayLabel", "dashboardTodayAgenda", "dashboardUpcoming", "dashboardAttention",
        "agendaTaskPane", "agendaTaskFilter", "agendaTaskList", "agendaTaskDialog", "agendaTaskForm", "agendaTaskHeading",
        "agendaTaskTitle", "agendaTaskType", "agendaTaskDue", "agendaTaskNote", "agendaTaskSubmit", "agendaTaskDelete", "agendaTaskClose",
        "agendaAttendancePane", "attendanceDate", "attendanceToday", "attendanceSummary", "attendanceList", "attendanceSort",
        "attendanceBulkStatus", "attendanceBulkScope", "attendanceMarkAll", "attendanceExport", "attendanceSave", "attendanceSaveStatus",
        "updateExamSelect", "selectAllStudents", "selectedStudentCount",
        "clearStudentSelectionBtn", "deleteSelectedStudentsBtn", "reportType", "classListOptions",
        "classListParents", "rankingReportOptions", "rankingExam", "rankingScope", "rankingClassFilter",
        "reportSubjectOptions", "reportSubjectDetails",
        "rankingSchoolFilter", "rankingProvinceFilter", "meetingReportOptions", "meetingReportStudent", "meetingPicker",
        "studentSummaryOptions", "summaryStudent", "summaryFamily", "summaryAddress", "summaryHealth",
        "summaryFamilyDetails", "summaryNote", "summaryMeeting", "summaryNoteSelect", "summaryMeetingSelect", "schoolLogo",
        "schoolLogoPreview", "reportStudentMeetingsBtn", "studentSummaryReportBtn", "photoCropDialog",
        "closePhotoCropBtn", "cancelPhotoCropBtn", "applyPhotoCropBtn", "cropFrame", "cropImage",
        "cropZoom", "cropCenterBtn", "scheduleDay", "schedulePeriod", "scheduleTime", "scheduleLesson",
        "scheduleGroup", "scheduleRoom", "scheduleColor", "scheduleNote", "saveScheduleItemBtn",
        "clearScheduleFormBtn", "scheduleBoard", "scheduleSummary", "lessonPlannerFrame",
        "lessonPlannerFocusDate", "lessonPlannerFocusInfo", "lessonPlannerPrevWeekBtn",
        "lessonPlannerTodayBtn", "lessonPlannerNextWeekBtn", "weeklyPlanWeekTitle", "weeklyPlanWeekInput",
        "weeklyPlanPrevBtn", "weeklyPlanNextBtn", "weeklyPlanTodayBtn", "weeklyPlanPeriodCount",
        "weeklyPlanUseRepeatBtn", "weeklyPlanSaveBtn", "weeklyPlanStatus", "weeklyPlanDayTabs",
        "weeklyPlanPreviewDayTabs", "weeklyPlanEditTab", "weeklyPlanPreviewTab",
        "weeklyPlanEditPane", "weeklyPlanPreviewPane",
        "weeklyPlanEditor", "weeklyPlanAnnouncements", "weeklyPlanEvents", "weeklyPlanSaveBadge",
        "weeklyPlanPrintSheet", "weeklyPlanPdfBtn", "weeklyPlanPngBtn", "weeklyPlanJpegBtn",
        "weeklyPlanShareBtn", "weeklyPlanEmailBtn", "weeklyPlanPrintBtn", "weeklyPlanShareDialog",
        "weeklyPlanShareCloseBtn", "weeklyPlanRecipient", "weeklyPlanNativeShareBtn", "weeklyPlanWhatsappBtn",
        "prevCalendarMonthBtn",
        "nextCalendarMonthBtn", "todayCalendarBtn", "requestNotificationBtn", "manageHolidaysBtn", "calendarTitle",
        "calendarGrid", "calendarEventDate", "calendarEventType", "calendarEventTime",
        "calendarEventTitle", "calendarReminder", "calendarEventNote", "saveCalendarEventBtn",
        "clearCalendarFormBtn", "selectedDayEvents", "birthdayDialog", "birthdayPopupBody",
        "closeBirthdayDialogBtn", "birthdayLaterBtn", "birthdaySeenBtn"
      ].forEach((id) => { els[id] = document.getElementById(id); });
    }

    function bindEvents() {
      bindAgendaDesk();
      bindBookAssessments();
      document.querySelectorAll(".nav button").forEach((button) => {
        button.addEventListener("click", () => showView(button.dataset.view));
      });

      document.querySelectorAll("[data-jump]").forEach((button) => {
        button.addEventListener("click", () => showView(button.dataset.jump));
      });
      bindAgendaTracking();

      els.activeClassSelect.addEventListener("change", () => {
        // Sınıf değişince yarım kalan elle sınav girişi sessizce kaybolmasın: önce kaydet ya da onay al.
        if (!finishClassEditing() || !canDiscardManualExam()) { els.activeClassSelect.value = state.activeClassId; return; }
        resetManualExam();
        state.activeClassId = els.activeClassSelect.value;
        selectedStudentIds.clear();
        saveState();
        renderAll();
      });

      els.quickAddClassBtn.addEventListener("click", () => {
        showView("dashboardView");
        const settings = els.newClassName?.closest("details");
        if (settings) settings.open = true;
        els.newClassName?.focus();
      });
      els.saveSettingsBtn.addEventListener("click", saveSettingsAndClass);
      els.renameClassBtn?.addEventListener('click', () => editClassFromPanel(state.activeClassId));
      els.addClassBtn.addEventListener("click", addClassFromPanel);
      els.teacherPhoto.addEventListener("change", handleTeacherPhotoUpload);
      els.schoolLogo.addEventListener("change", handleSchoolLogoUpload);
      els.deleteClassBtn.addEventListener("click", deleteActiveClass);
      els.studentSearch.addEventListener("input", renderStudents);
      els.addStudentBtn.addEventListener("click", () => openStudentDialog());
      els.studentRosterFile.addEventListener("change", () => clearStudentRosterImport(true));
      els.studentImportClass.addEventListener("change", () => clearStudentRosterImport());
      els.studentImportSheet.addEventListener("change", previewStudentRosterImport);
      els.previewStudentImportBtn.addEventListener("click", previewStudentRosterImport);
      els.confirmStudentImportBtn.addEventListener("click", commitStudentRosterImport);
      els.downloadStudentTemplateBtn.addEventListener("click", downloadStudentRosterTemplate);
      els.exportStudentRosterBtn.addEventListener("click", exportStudentRoster);
      els.excelFile.addEventListener("change", resetExamImport);
      els.mapExamColumnsBtn?.addEventListener('click', openExamColumnMapping);
      document.getElementById('remapExamImportBtn')?.addEventListener('click', () => {
        if (pendingImport?.edited && !confirm('Önizlemedeki düzeltmeler bırakılıp Excel sütunları yeniden eşleştirilsin mi?')) return;
        els.importReviewDialog.close();
        void openExamColumnMapping();
      });
      els.addMappingSubjectBtn?.addEventListener('click', () => addExamMappingSubject());
      els.applyExamMappingBtn?.addEventListener('click', applyExamColumnMapping);
      els.mappingHeaderRow?.addEventListener('change', renderExamMappingColumns);
      els.downloadAnalysisExcelBtn?.addEventListener('click', downloadAnalysisExcel);
      els.examImportSheet.addEventListener("change", () => { examImportVersion += 1; pendingImport = null; examColumnDraft = null; els.examColumnMapping.hidden = true; els.importSummary.textContent = ''; });
      els.downloadExamTemplateBtn.addEventListener("click", downloadExamTemplate);
      els.selectAllStudents.addEventListener("change", toggleSelectAllStudents);
      els.clearStudentSelectionBtn.addEventListener("click", clearStudentSelection);
      els.deleteSelectedStudentsBtn.addEventListener("click", deleteSelectedStudents);
      els.closeStudentDialogBtn.addEventListener("click", closeStudentEditor);
      els.cancelStudentBtn.addEventListener("click", () => {
        const keys = ["student", "note", "meeting"];
        if (keys.some(key => pendingFormSaves.has(key)) && !confirm("Henüz kaydedilmemiş alanlar bırakılsın mı? Önceden kaydedilen değişiklikler kalır.")) return;
        keys.forEach(clearFormSave);
        els.studentDialog.close();
      });
      els.studentDialog.addEventListener("cancel", (event) => { event.preventDefault(); closeStudentEditor(); });
      els.saveStudentBtn.addEventListener("click", closeStudentEditor);
      els.deleteStudentBtn.addEventListener("click", deleteStudentFromDialog);
      els.studentPhoto.addEventListener("change", handlePhotoUpload);
      els.studentPhotoFit.addEventListener("change", updatePhotoPreviewSettings);
      els.studentPhotoX.addEventListener("input", updatePhotoPreviewSettings);
      els.studentPhotoY.addEventListener("input", updatePhotoPreviewSettings);
      els.centerStudentPhotoBtn.addEventListener("click", centerStudentPhoto);
      els.closePhotoCropBtn.addEventListener("click", cancelPhotoCrop);
      els.cancelPhotoCropBtn.addEventListener("click", cancelPhotoCrop);
      els.applyPhotoCropBtn.addEventListener("click", applyPhotoCrop);
      els.cropCenterBtn.addEventListener("click", centerCropImage);
      els.cropZoom.addEventListener("input", updateCropZoom);
      els.cropFrame.addEventListener("pointerdown", startCropDrag);
      els.photoCropDialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        cancelPhotoCrop();
      });
      els.addNoteBtn.addEventListener("click", addNoteToStudent);
      els.addMeetingBtn.addEventListener("click", addMeetingToStudent);
      els.reportStudentMeetingsBtn.addEventListener("click", reportCurrentStudentMeetings);
      els.studentSummaryReportBtn.addEventListener("click", reportCurrentStudentSummary);
      els.importExamBtn.addEventListener("click", () => importExamFromExcel());
      els.updateExamSelect.addEventListener("change", handleUpdateExamSelection);
      els.closeImportReviewBtn.addEventListener("click", () => els.importReviewDialog.close());
      els.cancelImportReviewBtn.addEventListener("click", () => els.importReviewDialog.close());
      els.confirmImportReviewBtn.addEventListener("click", commitPendingImport);
      els.prepareManualExamBtn.addEventListener("click", renderManualExamEntry);
      els.saveManualExamBtn.addEventListener("click", saveManualExam);
      els.newOpticalExamBtn.addEventListener('click', () => startManualExam('answers'));
      els.openManualExamBtn.addEventListener('click', () => startManualExam('counts'));
      els.manualOpticalKeyBtn.addEventListener('click', () => setManualOpticalStage('key'));
      els.manualOpticalStudentsBtn.addEventListener('click', openManualOpticalStudents);
      els.cancelManualExamBtn.addEventListener("click", () => {
        if (!canDiscardManualExam()) return;
        resetManualExam(); renderManualExamSelectors(); renderManualExamEntry();
      });
      els.manualClass.addEventListener("change", () => {
        if (!finishClassEditing() || !canDiscardManualExam()) { els.manualClass.value = state.activeClassId; return; }
        resetManualExam();
        state.activeClassId = els.manualClass.value;
        selectedStudentIds.clear();
        saveState();
        renderAll();
        renderManualExamEntry();
      });
      els.manualStudent.addEventListener("change", renderManualExamEntry);
      els.examCategoryFilter.addEventListener('change', renderExams);
      els.manualExamCategory.addEventListener('change', changeManualExamCategory);
      els.manualEntryMode.addEventListener('change', changeManualEntryMode);
      els.addManualSubject.addEventListener('click', addManualSubject);
      els.manualPenaltyRule.addEventListener('change', () => {
        els.manualWrongPenalty.checked = els.manualPenaltyRule.value === '3';
        refreshManualScores();
        queueManualExamSave();
      });
      els.manualSubjects.addEventListener("input", renderManualExamEntry);
      els.manualSubjects.addEventListener("change", canonicalizeManualSubjects);
      document.getElementById('manualExamTemplate')?.addEventListener('change', event => applyManualTemplate(event.target.value));
      document.getElementById('rankingMinParticipation')?.addEventListener('change', buildReport);
      [els.manualSubjectPoints, els.manualMaxScore, els.manualWrongPenalty].forEach(input => {
        input.addEventListener("input", refreshManualScores);
      });
      [els.manualSubjects, els.manualSubjectPoints, els.manualMaxScore, els.manualWrongPenalty,
        els.manualExamName, els.manualExamType, els.manualExamDate, els.manualExamScope, els.manualShowRankings].forEach(input => {
        input.addEventListener("input", queueManualExamSave);
        input.addEventListener("change", queueManualExamSave);
      });
      window.addEventListener('beforeunload', event => {
        if (!agendaSessionCurrent()) return;
        flushFormSaves();
        if (!pendingFormSaves.size && !manualDraftDirty && !localSaveError && !failedPlannerBackup && !cloudSync.pending) return;
        event.preventDefault();
        event.returnValue = '';
      });
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) return;
        flushFormSaves();
        if (cloudSync.pending && cloudSync.ready) void saveCloudNow();
      });
      window.addEventListener("online", retryPendingCloudSave);
      els.reportStudent.addEventListener("change", () => { updateSubjectPicker(); buildReport(); });
      els.reportExam.addEventListener("change", () => { renderReportOptions(); updateSubjectPicker(); buildReport(); });
      document.querySelectorAll('[data-report-mode]').forEach(button => button.addEventListener('click', () => {
        els.reportType.value = button.dataset.reportMode;
        renderReportOptions(); buildReport();
      }));
      document.querySelector('.report-mode-tabs')?.addEventListener('keydown', event => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        const tabs=Array.from(document.querySelectorAll('[data-report-mode]'));
        const current=tabs.indexOf(document.activeElement);
        if(current<0)return;
        event.preventDefault();
        const index=event.key==='Home'?0:event.key==='End'?tabs.length-1:(current+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
        tabs[index].focus();tabs[index].click();
      });
      els.analysisTarget?.addEventListener('change', buildReport);
      els.analysisStudentNames?.addEventListener('change', buildReport);
      els.reportSubjectDetails?.addEventListener('change', buildReport);
      els.reportTopicBtn?.addEventListener('click', openReportTopics);
      els.closeReportTopics?.addEventListener('click', closeReportTopics);
      els.reportTopicDialog?.addEventListener('cancel', event => { event.preventDefault(); closeReportTopics(); });
      els.reportTopicForm?.addEventListener('submit', saveReportTopics);
      els.reportTopicExam?.addEventListener('change', () => switchReportTopicSelection(true));
      els.reportTopicSubject?.addEventListener('change', () => switchReportTopicSelection(false));
      els.addReportTopic?.addEventListener('click', () => addReportTopicRow());
      els.reportTopicRows?.addEventListener('input', () => { if (reportTopicDraft) reportTopicDraft.dirty = true; });
      els.refreshReportBtn.addEventListener("click", buildReport);
      els.reportType.addEventListener("change", () => {
        renderReportOptions();
        updateSubjectPicker();
        buildReport();
      });
      els.classListParents.addEventListener("change", buildReport);
      els.rankingExam.addEventListener("change", () => { renderRankingFilters(); buildReport(); });
      [els.rankingScope, els.rankingClassFilter, els.rankingSchoolFilter, els.rankingProvinceFilter]
        .forEach((input) => input.addEventListener("change", buildReport));
      els.meetingReportStudent.addEventListener("change", () => { renderMeetingPicker(); buildReport(); });
      els.summaryStudent.addEventListener("change", () => { renderSummaryPickers(); buildReport(); });
      [els.summaryFamily, els.summaryAddress, els.summaryHealth, els.summaryFamilyDetails, els.summaryNote, els.summaryMeeting]
        .forEach((input) => input.addEventListener("change", buildReport));
      els.summaryNoteSelect.addEventListener("change", buildReport);
      els.summaryMeetingSelect.addEventListener("change", buildReport);
      els.downloadPdfBtn.addEventListener("click", downloadPdf);
      els.downloadPngBtn.addEventListener("click", () => downloadImage("png"));
      els.downloadJpegBtn.addEventListener("click", () => downloadImage("jpeg"));
      els.shareWhatsappBtn.addEventListener("click", shareReportWhatsapp);
      els.exportBackupBtn.addEventListener("click", exportBackup);
      document.getElementById("exportCloudRecoveryBtn")?.addEventListener("click", exportCloudRecovery);
      document.querySelectorAll("[data-download-agenda-backup]").forEach(button => button.addEventListener("click", exportBackup));
      els.importBackupBtn.addEventListener("click", importBackup);
      els.clearAllBtn.addEventListener("click", clearAllData);
      els.cloudSaveNowBtn?.addEventListener("click", () => saveCloudNow({ manual: true }));
      els.cloudLoadNowBtn?.addEventListener("click", () => loadCloudNow({ manual: true }));
      els.cloudSaveNowBtnBackup?.addEventListener("click", () => saveCloudNow({ manual: true }));
      els.cloudLoadNowBtnBackup?.addEventListener("click", () => loadCloudNow({ manual: true }));
      els.saveScheduleItemBtn?.addEventListener("click", saveScheduleItem);
      els.clearScheduleFormBtn?.addEventListener("click", clearScheduleForm);
      els.lessonPlannerFrame?.addEventListener("load", syncLessonPlannerFrame);
      els.lessonPlannerFocusDate?.addEventListener("change", () => setLessonPlannerFocusDate(els.lessonPlannerFocusDate.value));
      els.lessonPlannerPrevWeekBtn?.addEventListener("click", () => shiftLessonPlannerFocus(-7));
      els.lessonPlannerTodayBtn?.addEventListener("click", () => setLessonPlannerFocusDate(today()));
      els.lessonPlannerNextWeekBtn?.addEventListener("click", () => shiftLessonPlannerFocus(7));
      els.weeklyPlanPrevBtn?.addEventListener("click", () => moveWeeklyPlanWeek(-7));
      els.weeklyPlanNextBtn?.addEventListener("click", () => moveWeeklyPlanWeek(7));
      els.weeklyPlanTodayBtn?.addEventListener("click", () => setWeeklyPlanWeek(today()));
      els.weeklyPlanWeekInput?.addEventListener("change", () => setWeeklyPlanWeek(els.weeklyPlanWeekInput.value));
      els.weeklyPlanPeriodCount?.addEventListener("change", changeWeeklyPlanPeriodCount);
      els.weeklyPlanUseRepeatBtn?.addEventListener("click", useRepeatedWeeklyPlan);
      els.weeklyPlanSaveBtn?.addEventListener("click", () => saveWeeklyPlan({ manual: true }));
      [els.weeklyPlanDayTabs, els.weeklyPlanPreviewDayTabs].filter(Boolean).forEach(group => {
        group.addEventListener("click", handleWeeklyPlanDayFocus);
      });
      document.querySelectorAll("[data-weekly-plan-tab]").forEach(button => {
        button.addEventListener("click", () => showWeeklyPlanTab(button.dataset.weeklyPlanTab));
      });
      document.querySelector(".weekly-plan-view-tabs")?.addEventListener("keydown", handleWeeklyPlanTabKeys);
      els.weeklyPlanEditor?.addEventListener("input", handleWeeklyPlanEditorInput);
      els.weeklyPlanEditor?.addEventListener("change", handleWeeklyPlanEditorInput);
      [els.weeklyPlanAnnouncements, els.weeklyPlanEvents].filter(Boolean).forEach(input => {
        input.addEventListener("input", queueWeeklyPlanSave);
        input.addEventListener("change", queueWeeklyPlanSave);
      });
      els.weeklyPlanPdfBtn?.addEventListener("click", downloadWeeklyPlanPdf);
      els.weeklyPlanPngBtn?.addEventListener("click", () => downloadWeeklyPlanImage("png"));
      els.weeklyPlanJpegBtn?.addEventListener("click", () => downloadWeeklyPlanImage("jpeg"));
      els.weeklyPlanShareBtn?.addEventListener("click", openWeeklyPlanShareDialog);
      els.weeklyPlanEmailBtn?.addEventListener("click", emailWeeklyPlan);
      els.weeklyPlanPrintBtn?.addEventListener("click", printWeeklyPlan);
      els.weeklyPlanShareCloseBtn?.addEventListener("click", () => els.weeklyPlanShareDialog?.close());
      els.weeklyPlanNativeShareBtn?.addEventListener("click", () => shareWeeklyPlanFile());
      els.weeklyPlanWhatsappBtn?.addEventListener("click", shareWeeklyPlanWhatsapp);
      window.addEventListener("message", handleLessonPlannerMessage);
      els.prevCalendarMonthBtn.addEventListener("click", () => moveCalendarMonth(-1));
      els.nextCalendarMonthBtn.addEventListener("click", () => moveCalendarMonth(1));
      els.todayCalendarBtn.addEventListener("click", goTodayCalendar);
      els.newCalendarNoteBtn?.addEventListener('click',()=>openCalendarComposer(selectedCalendarDate));
      document.querySelectorAll('[data-calendar-mode]').forEach(button=>button.addEventListener('click',()=>{
        calendarViewMode=button.dataset.calendarMode==='month'?'month':'week';renderCalendar();
      }));
      els.manageHolidaysBtn?.addEventListener("click", openHolidayManager);
      els.requestNotificationBtn.addEventListener("click", requestNotificationPermission);
      els.calendarEventDate.addEventListener("change", () => selectCalendarDate(els.calendarEventDate.value || today()));
      els.saveCalendarEventBtn.addEventListener("click", saveCalendarEvent);
      els.clearCalendarFormBtn.addEventListener("click", () => { if (flushFormSave("calendar")) clearCalendarForm(); });
      els.closeBirthdayDialogBtn.addEventListener("click", closeBirthdayDialog);
      els.birthdayLaterBtn.addEventListener("click", closeBirthdayDialog);
      els.birthdaySeenBtn.addEventListener("click", markBirthdayPopupSeen);
      els.birthdayDialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        closeBirthdayDialog();
      });

      document.querySelectorAll(".tab-btn").forEach((button) => {
        button.addEventListener("click", () => activateTab(button.dataset.tab));
      });
      const watch = (fields, key, save) => fields.filter(Boolean).forEach(field => {
        ["input", "change"].forEach(event => field.addEventListener(event, () => queueFormSave(key, save)));
      });
      watch([els.teacherName, els.schoolName, els.className, els.classYear], "settings", () => saveSettingsAndClass({ automatic: true }));
      watch([...els.studentDialog.querySelectorAll("#tabPersonal input:not([type=file]), #tabFamily input, #tabFamily select, #tabFamily textarea, #tabHealth textarea, #tabPersonal select, #tabPersonal textarea")], "student", saveStudentFromDialog);
      watch([els.noteText, els.noteDate], "note", () => addNoteToStudent({ automatic: true }));
      watch([els.meetingText, els.meetingDate, els.meetingType], "meeting", () => addMeetingToStudent({ automatic: true }));
      watch([els.calendarEventDate, els.calendarEventType, els.calendarEventTime, els.calendarEventTitle, els.calendarReminder, els.calendarEventNote], "calendar", () => saveCalendarEvent({ automatic: true }));
    }

    function queueFormSave(key, save) {
      if (!agendaSessionCurrent()) return;
      try { agendaStorage.setItem(`${STORE_KEY}.dirty`, '1'); } catch {}
      clearTimeout(pendingFormSaves.get(key)?.timer);
      pendingFormSaves.set(key, { save, timer: setTimeout(() => flushFormSave(key), FORM_AUTOSAVE_MS) });
      renderCloudSyncStatus();
    }

    function clearFormSave(key) {
      clearTimeout(pendingFormSaves.get(key)?.timer);
      pendingFormSaves.delete(key);
    }

    function flushFormSave(key) {
      const job = pendingFormSaves.get(key);
      if (!job) return true;
      clearTimeout(job.timer);
      if (job.save() === false) return false;
      clearFormSave(key);
      renderCloudSyncStatus();
      return true;
    }

    function flushFormSaves() {
      for (const key of pendingFormSaves.keys()) flushFormSave(key);
    }

    function loadState(empty = false) {
      try {
        const parsed = empty ? null : JSON.parse(agendaStorage.getItem(STORE_KEY));
        if (parsed && Array.isArray(parsed.classes)) return normalizeState(parsed);
      } catch (error) {
        console.warn(error);
      }
      return normalizeState({
        teacher: { name: "Kemal Öğretmen", schoolName: "" },
        classes: [],
        students: [],
        exams: [],
        activeClassId: null,
        updatedAt: null
      });
    }

    function normalizeState(input) {
      input.teacher = input.teacher || { name: "Kemal Öğretmen", schoolName: "" };
      input.classes = Array.isArray(input.classes) ? input.classes : [];
      input.students = Array.isArray(input.students) ? input.students : [];
      input.exams = Array.isArray(input.exams) ? input.exams : [];
      input.scheduleItems = Array.isArray(input.scheduleItems) ? input.scheduleItems : [];
      input.weeklyPlans = Array.isArray(input.weeklyPlans)
        ? input.weeklyPlans.filter(item => item && typeof item.classId === "string" && isDateKey(item.weekStart)).map(normalizeWeeklyPlan)
        : [];
      input.calendarEvents = Array.isArray(input.calendarEvents) ? input.calendarEvents : [];
      input.teacherTasks = Array.isArray(input.teacherTasks) ? input.teacherTasks.filter(item => item && typeof item.id === "string" && typeof item.title === "string") : [];
      input.attendanceRecords = Array.isArray(input.attendanceRecords) ? input.attendanceRecords.filter(item => item && typeof item.classId === "string" && isDateKey(item.date) && Array.isArray(item.marks)) : [];
      input.birthdayReminderLog = input.birthdayReminderLog && typeof input.birthdayReminderLog === "object" ? input.birthdayReminderLog : {};
      input.birthdaySnoozeLog = input.birthdaySnoozeLog && typeof input.birthdaySnoozeLog === "object" ? input.birthdaySnoozeLog : {};
      input.lessonPlannerFocusDate = today();
      input.lessonPlannerAutomaticWeek = calendarMondayKey(new Date());
      return input;
    }

    function saveState(options = {}) {
      if (!agendaSessionCurrent()) return false;
      if (!options.preserveTimestamp) state.updatedAt = new Date().toISOString();
      try {
        agendaStorage.setItem(STORE_KEY, JSON.stringify(state));
        if (localSaveError && !options.skipCloud && pendingFormSaves.size <= 1) {
          localSaveError = "";
          failedAgendaBackup = null;
          renderCloudSyncStatus();
        }
        if (!options.skipCloud) queueCloudSave();
        return true;
      } catch (error) {
        console.error(error);
        const message = error?.name === "QuotaExceededError"
          ? "Tarayıcı depolama alanı doldu. Sayfayı kapatmadan ajanda yedeğini indirin."
          : "Değişiklikler bu cihaza kaydedilemedi. Sayfayı kapatmadan ajanda yedeğini indirin.";
        if (!options.skipCloud) {
          failedAgendaBackup = buildCloudSnapshot();
          localSaveError = message;
          renderCloudSyncStatus();
        }
        toast(message);
        return false;
      }
    }

    async function initCloudSync() {
      renderCloudSyncStatus();
      if (!window.kemalUserAuth || typeof window.kemalUserAuth.ready !== "function") {
        setCloudSyncStatus("local", "Yerel mod", "Giriş altyapısı yüklenemediği için veriler bu tarayıcıda saklanıyor.");
        return;
      }
      window.addEventListener("kemal-user-auth-changed", () => {
        const current = window.kemalUserAuth.getState?.();
        if (agendaAccess.started && (!current?.user || current.user.id !== agendaAccess.userId ||
            (current.profile && !activeTeacher(current)))) { lockAgendaSession(); return; }
        refreshCloudSyncAuth({ silent: true });
      });
      await refreshCloudSyncAuth();
    }

    async function refreshCloudSyncAuth(options = {}) {
      setCloudSyncStatus("syncing", "Oturum kontrol ediliyor", "Kayıtlı öğretmen hesabı bulunursa bulut senkronu açılır.");
      try {
        const authState = await window.kemalUserAuth.ready();
        const user = authState?.user || null;
        const profile = authState?.profile || {};
        if (!user?.id) {
          showAgendaGate('Öğrenci bilgilerinizi korumak için onaylı öğretmen hesabınızla giriş yapın.');
          disableCloudSync("Yerel mod", "Giriş yapılmadığı için ajanda verileri yalnızca bu tarayıcıda saklanıyor.");
          return;
        }
        if (profile.role !== "teacher" || profile.active === false || (profile.approval_status && profile.approval_status !== "active")) {
          showAgendaGate('Bu alan yalnızca onaylı öğretmen hesabıyla açılabilir.');
          disableCloudSync("Yerel mod", "Bulut senkron yalnızca aktif öğretmen hesaplarında çalışır.");
          return;
        }
        if (cloudSync.userId !== user.id) {
          cloudSync.rowVersion = null; cloudSync.rowChecked = false; cloudSync.ready = false;
          // The owned mobile bootstrap records which server revision produced
          // this local snapshot. A server read alone cannot establish lineage.
          const base = window.__KEMAL_AGENDA_LOCAL_BASE__;
          if (base?.checked && (typeof base.revision === "string" || base.revision === null)) {
            cloudSync.rowVersion = base.revision; cloudSync.rowChecked = true;
          } else restoreCloudVersion(user.id);
        }
        cloudSync.client = window.kemalUserAuth.getClient();
        cloudSync.userId = user.id;
        cloudSync.enabled = true;
        if (!await startAgendaSession(user)) return;
        setCloudSyncStatus("syncing", "Bulut kontrol ediliyor", "Ajandanızın son bulut kaydı karşılaştırılıyor.");
        await reconcileCloudState(options);
        openLinkedAgendaStudent();
      } catch (error) {
        console.warn(error);
        disableCloudSync("Yerel mod", "Bulut bağlantısı kurulamadı; yerel kayıt açık kalır.");
      }
    }

    function disableCloudSync(status, detail) {
      const interrupted = cloudSync.enabled && cloudSync.pending;
      clearTimeout(cloudSync.timer);
      cloudSync.saveAgain = false;
      cloudSync.ready = false;
      cloudSync.enabled = false;
      cloudSync.client = null;
      cloudSync.userId = "";
      cloudSync.rowVersion = null;
      cloudSync.rowChecked = false;
      if (interrupted) setCloudSyncError("Bulut oturumu kapandı. Cihazdaki kayıt korunuyor; yeniden giriş yapın veya yedeğini indirin.");
      else setCloudSyncStatus("local", status, detail);
    }

    async function reconcileCloudState(options = {}) {
      const userId = cloudSync.userId;
      try {
        const row = await fetchCloudRow();
        if (userId !== cloudSync.userId || cloudSync.saving || cloudSync.loading) return;
        const owner = agendaStorage.getItem(`${STORE_KEY}.owner`);
        if (owner && owner !== cloudSync.userId && localHasMeaningfulAgenda()) {
          cloudSync.ready = false;
          setCloudSyncError('Bu cihazdaki ajanda başka hesaba ait. Yerel kayıt korunuyor; Buluttan Al ile kendi ajandanızı açın.');
          return;
        }
        if (!row) {
          acceptCloudVersion(null);
          cloudSync.ready = true;
          if (cloudSync.pending && localHasMeaningfulAgenda()) { queueCloudSave(); return; }
          setCloudSyncStatus("ready", "Bulut hazır", localHasMeaningfulAgenda()
            ? "Bu cihazdaki kayıt ilk değişiklikte buluta aktarılacak. İsterseniz Şimdi Buluta Kaydet düğmesini kullanın."
            : "Bu öğretmen hesabı için henüz bulut ajandası yok.");
          return;
        }

        if (cloudSnapshotMatches(row)) {
          acceptCloudVersion(row);
          cloudSync.ready = true;
          cloudSync.pending = false;
          if (!pendingFormSaves.size && !manualDraftDirty && !localSaveError && !failedPlannerBackup) agendaStorage.removeItem(`${STORE_KEY}.dirty`);
          markAgendaSynced();
          cloudSync.retryCount = 0;
          cloudSync.lastSavedAt = row.updated_at || row.client_updated_at || "";
          setCloudSyncStatus("ready", "Bulut güncel", `Son kayıt: ${formatCloudDate(row.updated_at || row.client_updated_at)} · ${formatBytes(row.storage_bytes || 0)}.`);
          return;
        }
        if (localAgendaHasCleanCloudReceipt(userId)) {
          if (!await applyCloudRow(row)) return;
          cloudSync.ready = true;
          cloudSync.lastLoadedAt = new Date().toISOString();
          setCloudSyncStatus('ready', 'Buluttan yüklendi', `Güncel ajanda otomatik alındı. Son kayıt: ${formatCloudDate(row.updated_at || row.client_updated_at)}.`);
          return;
        }
        if (localHasMeaningfulAgenda() && cloudSync.rowChecked && cloudSync.rowVersion === row.updated_at) {
          cloudSync.ready = true;
          await saveCloudNow({ silent: true });
          return;
        }
        const remoteTime = remoteUpdatedTime(row);
        const localTime = Date.parse(state.updatedAt || "") || 0;
        // Opening the page creates a default class. That initialization must
        // never win against a real cloud record just because its clock is newer.
        if (!localHasMeaningfulAgenda() || (!options.retry && remoteTime && remoteTime > localTime + 2000)) {
          const shouldAsk = localHasMeaningfulAgenda() && localTime;
          const shouldLoad = !shouldAsk || confirm("Bulutta bu cihazdakinden daha yeni bir Öğretmen Ajandası kaydı var. Buluttaki veriyi bu cihaza yükleyelim mi? Mevcut yerel kayıt güvenlik yedeği olarak saklanacak.");
          if (shouldLoad) {
            if (!await applyCloudRow(row)) return;
            cloudSync.ready = true;
            cloudSync.lastLoadedAt = new Date().toISOString();
            setCloudSyncStatus("ready", "Buluttan yüklendi", `Son bulut kaydı bu cihaza alındı. Veri boyutu: ${formatBytes(row.storage_bytes || 0)}.`);
            if (!options.silent) toast("Buluttaki ajanda bu cihaza yüklendi.");
            return;
          }
          cloudSync.ready = false;
          setCloudSyncError("Yerel kayıt korundu. Buluttaki yeni kayıt alınmadı; iki sürümü karşılaştırıp hangisini kullanacağınızı seçin.");
          return;
        }

        // A newer device clock cannot establish the local document's lineage.
        cloudSync.ready = false;
        setCloudSyncError("Bu cihazdaki ajandanın bulut sürümü doğrulanamadı. Yerel kayıt korundu; Yedek bölümünden yedek alıp son bulut kaydını yükleyin. Cihaz saati tek başına buluttaki kaydın üzerine yazılmasına izin vermez.");
      } catch (error) {
        if (userId !== cloudSync.userId) return;
        console.warn(error);
        setCloudSyncError(cloudErrorMessage(error));
        scheduleCloudRetry(error);
      }
    }

    function queueCloudSave() {
      if (!agendaSessionCurrent()) return;
      cloudSync.pending = true;
      try { agendaStorage.setItem(`${STORE_KEY}.dirty`, '1'); } catch {}
      if (!cloudSync.enabled || !cloudSync.client || !cloudSync.userId || cloudSync.applyingRemote) return;
      // Edits/deletions made during a slow request need a second snapshot.
      if (cloudSync.saving) { cloudSync.saveAgain = true; return; }
      if (!cloudSync.ready) return;
      clearTimeout(cloudSync.timer);
      cloudSync.timer = setTimeout(() => {
        if (cloudSync.pending) void saveCloudNow({ queued: true });
      }, CLOUD_SYNC_DEBOUNCE_MS);
      setCloudSyncStatus("syncing", "Buluta kaydedilecek", "Değişiklikler birkaç saniye içinde öğretmen hesabınıza aktarılır.");
    }

    function retryPendingCloudSave() {
      if (!cloudSync.enabled || !cloudSync.pending || cloudSync.saving || cloudSync.loading || cloudSync.applyingRemote) return;
      clearTimeout(cloudSync.timer);
      // Re-read first: the previous write might have completed after a timeout.
      return reconcileCloudState({ silent: true, retry: true });
    }

    function scheduleCloudRetry(error) {
      if (!cloudSync.pending || !isCloudConnectionError(error) || cloudSync.retryCount >= 3) return;
      const delay = 4000 * (2 ** cloudSync.retryCount++);
      clearTimeout(cloudSync.timer);
      cloudSync.timer = setTimeout(retryPendingCloudSave, delay);
    }

    function isCloudConnectionError(error) {
      return /abort|fetch|network|time.?out|connection|50[234]|522/i.test(String(error?.message || error || ""));
    }

    function cloudRequest(query) {
      if (typeof query.abortSignal !== "function") return query.maybeSingle();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      return Promise.resolve(query.abortSignal(controller.signal).maybeSingle()).finally(() => clearTimeout(timeout));
    }

    async function saveCloudNow(options = {}) {
      if (!cloudSync.enabled || !cloudSync.client || !cloudSync.userId) {
        if (options.manual) toast("Bulut senkron için aktif öğretmen hesabıyla giriş yapılmalı.");
        renderCloudSyncStatus();
        return false;
      }
      if (cloudSync.saving || cloudSync.loading || cloudSync.applyingRemote) return false;
      const userId = cloudSync.userId;
      const client = cloudSync.client;
      clearTimeout(cloudSync.timer);
      cloudSync.saving = true;
      setCloudSyncStatus("syncing", "Buluta kaydediliyor", "Yerel ajanda verisi öğretmen hesabınıza aktarılıyor.");
      try {
        let expectedRevision = cloudSync.rowVersion;
        let checked = cloudSync.rowChecked;
        let snapshot;
        const ownerKey = `${STORE_KEY}.owner`;
        const owner = agendaStorage.getItem(ownerKey);
        if (owner && owner !== userId) throw new Error('Bu cihazdaki ajanda başka hesaba ait. Yerel yedeği aldıktan sonra Buluttan Al ile kendi ajandanızı açın.');
        if (!options.manual && !cloudSync.ready) return false;
        if (options.manual && (!cloudSync.rowChecked || !cloudSync.ready)) {
          const latest = await fetchCloudRow();
          if (userId !== cloudSync.userId || client !== cloudSync.client) return false;
          if (owner !== agendaStorage.getItem(ownerKey)) throw new Error("Cihazdaki ajanda hesabı değişti. Yeniden deneyin.");
          if (latest && !cloudSnapshotMatches(latest)) {
            if (!confirm('Cihaz ve bulut ajandaları farklı. Bu cihazdaki sürüm buluttaki sürümün yerine yazılsın mı? İki sürüm de bu cihazda yedeklenecek ve Yedek bölümünden indirilebilecek.')) {
              setCloudSyncError('İşlem iptal edildi. Yerel ve bulut kayıtları değiştirilmedi.');
              return false;
            }
            snapshot = buildCloudSnapshot();
            const storedAgenda = agendaStorage.getItem(STORE_KEY);
            await writeCloudRecovery(userId, snapshot, latest);
            if (userId !== cloudSync.userId || client !== cloudSync.client) return false;
            if (JSON.stringify(snapshot) !== JSON.stringify(buildCloudSnapshot()) ||
                owner !== agendaStorage.getItem(ownerKey) || storedAgenda !== agendaStorage.getItem(STORE_KEY)) {
              throw new Error("Yedek alınırken cihazdaki kayıt değişti. Hiçbir bulut kaydı değiştirilmedi; yeniden deneyin.");
            }
          }
          // A read (even after confirmation) is not a persisted write baseline.
          expectedRevision = latest?.updated_at || null;
          checked = true;
        }
        if (!checked) throw new Error("Bulut kaydı henüz doğrulanmadı. Önce bulut kontrolünün tamamlanmasını bekleyin.");
        snapshot ||= buildCloudSnapshot();
        const bytes = payloadBytes(snapshot);
        if (bytes > CLOUD_SYNC_MAX_BYTES) {
          throw new Error(`Ajanda verisi bulut sınırını aşıyor (${formatBytes(bytes)}). Fotoğrafları küçültüp tekrar deneyin ya da JSON yedek kullanın.`);
        }
        const payload = {
          user_id: userId,
          agenda_state: snapshot.agendaState,
          lesson_planner_state: snapshot.lessonPlannerState,
          app_version: "teacher-agenda-v1",
          storage_bytes: bytes,
          client_updated_at: snapshot.agendaState.updatedAt || new Date().toISOString()
        };
        // Compare the server revision we loaded, not just the client's clock.
        // A second device's work must survive a stale autosave on this device.
        let query = client.from(CLOUD_SYNC_TABLE);
        query = expectedRevision
          ? query.update(payload).eq("user_id", userId).eq("updated_at", expectedRevision)
          : query.insert(payload);
        const result = await cloudRequest(query.select("updated_at,storage_bytes"));
        if (userId !== cloudSync.userId || client !== cloudSync.client) return false;
        if (result.error && result.error.code !== "23505") throw result.error;
        if (!result.data) {
          cloudSync.ready = false;
          throw new Error("Ajanda başka bir cihazda değişti. Yerel çalışmanız korundu; Yedek bölümünden son bulut kaydını yükleyip yeniden deneyin.");
        }
        acceptCloudVersion(result.data);
        cloudSync.ready = true;
        cloudSync.pending = cloudSync.saveAgain;
        if (!cloudSync.pending && !pendingFormSaves.size && !manualDraftDirty && !localSaveError && !failedPlannerBackup) agendaStorage.removeItem(`${STORE_KEY}.dirty`);
        if (!cloudSync.pending) markAgendaSynced();
        cloudSync.retryCount = 0;
        cloudSync.lastSavedAt = result.data?.updated_at || new Date().toISOString();
        setCloudSyncStatus("ready", "Buluta kaydedildi", `Son kayıt: ${formatCloudDate(cloudSync.lastSavedAt)} · Veri: ${formatBytes(result.data?.storage_bytes || bytes)}.`);
        if (options.manual) toast("Ajanda buluta kaydedildi.");
        return true;
      } catch (error) {
        if (userId !== cloudSync.userId || client !== cloudSync.client) return false;
        console.warn(error);
        cloudSync.pending = true;
        setCloudSyncError(cloudErrorMessage(error));
        scheduleCloudRetry(error);
        if (options.manual) toast(cloudErrorMessage(error));
        return false;
      } finally {
        cloudSync.saving = false;
        renderCloudSyncStatus();
        if (cloudSync.saveAgain && userId === cloudSync.userId && client === cloudSync.client) {
          cloudSync.saveAgain = false;
          queueCloudSave();
        }
      }
    }

    async function loadCloudNow(options = {}) {
      if (!cloudSync.enabled || !cloudSync.client || !cloudSync.userId) {
        if (options.manual) toast("Buluttan yüklemek için aktif öğretmen hesabıyla giriş yapılmalı.");
        renderCloudSyncStatus();
        return false;
      }
      if (cloudSync.loading || cloudSync.saving || cloudSync.applyingRemote) return false;
      flushFormSaves();
      if (pendingFormSaves.size || manualDraftDirty || localSaveError || failedPlannerBackup) {
        if (options.manual) toast("Tamamlanmamış veya kaydedilememiş değişiklikler var. Önce onları tamamlayın ya da yedek alın.");
        return false;
      }
      const userId = cloudSync.userId;
      cloudSync.loading = true;
      try {
        setCloudSyncStatus("syncing", "Buluttan alınıyor", "Öğretmen hesabınızdaki son ajanda kaydı okunuyor.");
        const row = await fetchCloudRow();
        if (userId !== cloudSync.userId) return false;
        if (!row) {
          const owner = agendaStorage.getItem(`${STORE_KEY}.owner`);
          if (owner && owner !== userId && localHasMeaningfulAgenda()) {
            cloudSync.ready = false;
            throw new Error("Bu hesapta bulut ajandası bulunamadı. Bu cihazdaki diğer hesaba ait kayıt korunuyor.");
          }
          acceptCloudVersion(null);
          cloudSync.ready = true;
          setCloudSyncStatus("ready", "Bulut hazır", "Bu hesapta henüz bulut ajandası bulunamadı.");
          if (options.manual) toast("Bulutta kayıtlı ajanda bulunamadı.");
          return false;
        }
        const shouldLoad = !localHasMeaningfulAgenda() || confirm("Buluttaki son ajanda kaydı bu cihaza yüklensin mi? Mevcut yerel kayıt güvenlik yedeği olarak saklanacak.");
        if (!shouldLoad) {
          renderCloudSyncStatus();
          return false;
        }
        if (!await applyCloudRow(row)) return false;
        cloudSync.ready = true;
        cloudSync.lastLoadedAt = new Date().toISOString();
        setCloudSyncStatus("ready", "Buluttan yüklendi", `Son bulut kaydı bu cihaza alındı. Veri boyutu: ${formatBytes(row.storage_bytes || 0)}.`);
        if (options.manual) toast("Buluttaki ajanda yüklendi.");
        return true;
      } catch (error) {
        if (userId !== cloudSync.userId) return false;
        console.warn(error);
        setCloudSyncError(cloudErrorMessage(error));
        if (options.manual) toast(cloudErrorMessage(error));
        return false;
      } finally {
        cloudSync.loading = false;
        renderCloudSyncStatus();
      }
    }

    async function fetchCloudRow() {
      const result = await cloudRequest(cloudSync.client
        .from(CLOUD_SYNC_TABLE)
        .select("agenda_state,lesson_planner_state,client_updated_at,updated_at,storage_bytes")
        .eq("user_id", cloudSync.userId));
      if (result.error) throw result.error;
      if (result.data && (!result.data.agenda_state ||
          !Array.isArray(result.data.agenda_state.classes) || !Array.isArray(result.data.agenda_state.students) ||
          !Array.isArray(result.data.agenda_state.exams) || typeof result.data.updated_at !== "string")) {
        throw new Error("Buluttaki ajanda kaydı geçerli görünmüyor. Yerel kayıt korundu.");
      }
      return result.data || null;
    }

    function acceptCloudVersion(row) {
      cloudSync.rowVersion = row?.updated_at || null;
      cloudSync.rowChecked = true;
      if (cloudSync.userId) {
        try {
          agendaStorage.setItem(`${STORE_KEY}.base.${cloudSync.userId}`, JSON.stringify({ revision: cloudSync.rowVersion }));
          agendaStorage.setItem(`${STORE_KEY}.owner`, cloudSync.userId);
        } catch (error) { console.warn('Bulut sürüm bilgisi cihazda saklanamadı.'); }
      }
    }

    function restoreCloudVersion(userId) {
      try {
        if (agendaStorage.getItem(`${STORE_KEY}.owner`) !== userId) return;
        const base = JSON.parse(agendaStorage.getItem(`${STORE_KEY}.base.${userId}`));
        if (base && (typeof base.revision === 'string' || base.revision === null)) {
          cloudSync.rowVersion = base.revision;
          cloudSync.rowChecked = true;
        }
      } catch (error) { /* Missing lineage requires an explicit recovery, never an overwrite. */ }
    }

    function cloudSnapshotMatches(row) {
      // Focus/navigation and reminder delivery logs are local UI state. Ignore
      // them when recognizing an otherwise identical saved cloud document.
      function comparableAgenda(value) {
        const copy = normalizeState(JSON.parse(JSON.stringify(value)));
        for (const key of ["updatedAt", "lessonPlannerFocusDate", "lessonPlannerAutomaticWeek", "birthdayReminderLog", "birthdaySnoozeLog"]) delete copy[key];
        return copy;
      }
      function comparablePlanner(value) {
        if (!value || typeof value !== "object") return null;
        const copy = JSON.parse(JSON.stringify(value));
        for (const key of ["currentWeek", "lastFocusDate", "activeSinif"]) delete copy[key];
        // Official defaults are derived; teacher overrides remain part of the cloud document.
        copy.tatiller = (copy.tatiller || []).filter(item => item.source !== 'tr-official' || item.customized || item.disabled);
        return copy;
      }
      function stable(value) {
        if (Array.isArray(value)) return value.map(stable);
        if (!value || typeof value !== "object") return value;
        return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
      }
      return JSON.stringify(stable({ agenda: comparableAgenda(state), planner: comparablePlanner(readLessonPlannerBackup()) })) ===
        JSON.stringify(stable({ agenda: comparableAgenda(row.agenda_state), planner: comparablePlanner(row.lesson_planner_state) }));
    }

    async function applyCloudRow(row) {
      const incoming = row?.agenda_state;
      if (!incoming || !Array.isArray(incoming.classes) || !Array.isArray(incoming.students) || !Array.isArray(incoming.exams)) {
        throw new Error("Buluttaki ajanda kaydı geçerli görünmüyor.");
      }
      if (cloudSync.applyingRemote) return false;
      if (pendingFormSaves.size || manualDraftDirty || localSaveError || failedPlannerBackup) {
        throw new Error("Kaydedilmemiş değişiklikler nedeniyle bulut sürümü yüklenmedi. Cihazdaki kayıt korunuyor.");
      }
      const userId = cloudSync.userId;
      const client = cloudSync.client;
      const ownerKey = `${STORE_KEY}.owner`;
      const owner = agendaStorage.getItem(ownerKey);
      const snapshot = buildCloudSnapshot();
      const storedAgenda = agendaStorage.getItem(STORE_KEY);
      const storedPlanner = agendaStorage.getItem(LESSON_PLANNER_STORE_KEY);
      cloudSync.applyingRemote = true;
      try {
        if (localHasMeaningfulAgenda()) {
          const backupOwner = owner || userId;
          await writeCloudRecovery(backupOwner, snapshot, backupOwner === userId ? row : null);
        }
        if (userId !== cloudSync.userId || client !== cloudSync.client) return false;
        if (pendingFormSaves.size || manualDraftDirty || localSaveError || failedPlannerBackup || agendaStorage.getItem(ownerKey) !== owner ||
            agendaStorage.getItem(STORE_KEY) !== storedAgenda ||
            agendaStorage.getItem(LESSON_PLANNER_STORE_KEY) !== storedPlanner ||
            JSON.stringify(snapshot) !== JSON.stringify(buildCloudSnapshot())) {
          throw new Error("Yedek alınırken cihazdaki kayıt değişti. Buluttaki sürüm yüklenmedi; yeniden deneyin.");
        }
        const next = normalizeState(JSON.parse(JSON.stringify(incoming)));
        ensureAgendaClass(next);
        // A null planner can be a legacy cloud record, not a deletion.
        const planner = row.lesson_planner_state || (owner && owner !== userId ? { siniflar: [], programs: {}, tatiller: [] } : null);
        const entries = [[STORE_KEY, storedAgenda, JSON.stringify(next)]];
        if (planner) entries.push([LESSON_PLANNER_STORE_KEY, storedPlanner, JSON.stringify(planner)]);
        persistCloudDownload(entries);
        state = next;
        if (planner) notifyPlannerRestored(planner);
        ensureInitialClass();
        renderAll();
        acceptCloudVersion(row);
        cloudSync.pending = false;
        agendaStorage.removeItem(`${STORE_KEY}.dirty`);
        markAgendaSynced();
        cloudSync.retryCount = 0;
        return true;
      } finally {
        cloudSync.applyingRemote = false;
      }
    }

    function persistCloudDownload(entries) {
      if (!agendaSessionCurrent()) throw new Error('Ajanda oturumu kapandı.');
      // Free space from smaller replacements before writing larger ones.
      const sizeChange = ([, oldValue, nextValue]) => (nextValue?.length || 0) - (oldValue?.length || 0);
      const write = (key, value) => value === null ? agendaStorage.removeItem(key) : agendaStorage.setItem(key, value);
      const applied = [];
      try {
        for (const entry of entries.sort((a, b) => sizeChange(a) - sizeChange(b))) {
          if (entry[1] === entry[2]) continue;
          write(entry[0], entry[2]);
          applied.push(entry);
        }
      } catch (error) {
        for (const [key, previous] of applied.reverse()) {
          try { write(key, previous); } catch (rollbackError) { console.warn("Yerel kayıt geri yazılamadı.", rollbackError); }
        }
        throw error;
      }
    }

    function markAgendaSynced() {
      if (!agendaSessionCurrent() || pendingFormSaves.size || manualDraftDirty) return;
      try { agendaStorage.setItem(`${STORE_KEY}.synced`, JSON.stringify({ owner: cloudSync.userId, updatedAt: state.updatedAt })); } catch {}
    }

    function localAgendaHasCleanCloudReceipt(userId) {
      if (cloudSync.pending || pendingFormSaves.size || manualDraftDirty || localSaveError || failedPlannerBackup ||
          agendaStorage.getItem(`${STORE_KEY}.dirty`) || agendaStorage.getItem(`${STORE_KEY}.owner`) !== userId) return false;
      try {
        const receipt = JSON.parse(agendaStorage.getItem(`${STORE_KEY}.synced`) || 'null');
        return receipt?.owner === userId && typeof receipt.updatedAt === 'string' && receipt.updatedAt === state.updatedAt;
      } catch { return false; }
    }

    function buildCloudSnapshot() {
      return {
        agendaState: JSON.parse(JSON.stringify(state)),
        lessonPlannerState: readLessonPlannerBackup()
      };
    }

    function accessCloudRecovery(owner, record) {
      return new Promise((resolve, reject) => {
        if (!agendaSessionCurrent()) { reject(new Error('Ajanda oturumu kapandı.')); return; }
        if (window.__KEMAL_AGENDA_DEVICE_STORAGE__) {
          if (record) volatileRecovery.set(owner, JSON.parse(JSON.stringify(record)));
          resolve(volatileRecovery.get(owner)); return;
        }
        if (!owner || !window.indexedDB) { reject(new Error("Kurtarma deposu açılamadı.")); return; }
        const request = window.indexedDB.open("kemal-ogretmen-ajandasi-recovery", 1);
        request.onupgradeneeded = () => request.result.createObjectStore(CLOUD_BACKUP_STORE);
        request.onerror = () => reject(request.error || new Error("Kurtarma deposu açılamadı."));
        request.onblocked = () => reject(new Error("Kurtarma deposu başka bir sekmede açık."));
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => db.close();
          try {
            const tx = db.transaction(CLOUD_BACKUP_STORE, record ? "readwrite" : "readonly");
            const store = tx.objectStore(CLOUD_BACKUP_STORE);
            const operation = record ? store.put(record, owner) : store.get(owner);
            tx.oncomplete = () => { db.close(); resolve(operation.result); };
            tx.onabort = tx.onerror = () => { db.close(); reject(tx.error || operation.error || new Error("Kurtarma işlemi tamamlanmadı.")); };
          } catch (error) { db.close(); reject(error); }
        };
      });
    }

    async function writeCloudRecovery(owner, local, remote) {
      try {
        await accessCloudRecovery(owner, {
          local,
          cloud: remote ? { agendaState: remote.agenda_state, lessonPlannerState: remote.lesson_planner_state || null } : null
        });
      } catch (error) {
        console.warn("Ajanda kurtarma yedeği saklanamadı.", error);
        throw new Error("Güvenlik yedeği bu tarayıcıda saklanamadı. Hiçbir sürümün üzerine yazılmadı. Yedek bölümünden yerel JSON yedeğini indirin.");
      }
    }

    function localHasMeaningfulAgenda() {
      return Boolean(
        state.students.length ||
        state.exams.length ||
        state.scheduleItems?.length ||
        state.weeklyPlans?.length ||
        state.calendarEvents?.length ||
        state.teacherTasks?.length ||
        state.attendanceRecords?.length ||
        (state.classes.length > 1) ||
        state.classes.some(item => item?.name && item.name !== "Sınıfım") ||
        state.teacher?.photo ||
        state.teacher?.schoolLogo ||
        state.teacher?.schoolName ||
        lessonPlannerHasMeaningfulData(readLessonPlannerBackup())
      );
    }

    function lessonPlannerHasMeaningfulData(planner) {
      if (!planner || typeof planner !== "object") return false;
      return Boolean(Object.values(planner.programs || {}).some(days => Object.values(days || {}).some(items => Array.isArray(items) && items.some(item => item?.ders && !item?.isHoliday))) ||
        Object.values(planner.yillikPlanlar || {}).some(items => Array.isArray(items) && items.length) || planner.etutler?.length);
    }

    function payloadBytes(payload) {
      const text = JSON.stringify(payload);
      if (window.TextEncoder) return new TextEncoder().encode(text).length;
      return new Blob([text]).size;
    }

    function remoteUpdatedTime(row) {
      return Date.parse(row?.client_updated_at || row?.agenda_state?.updatedAt || row?.updated_at || "") || 0;
    }

    function setCloudSyncStatus(mode, status, detail) {
      cloudSync.mode = mode;
      cloudSync.status = status;
      cloudSync.detail = detail;
      cloudSync.lastError = mode === "error" ? detail : "";
      renderCloudSyncStatus();
    }

    function setCloudSyncError(message) {
      setCloudSyncStatus("error", "Bulut uyarısı", message);
    }

    function cloudErrorMessage(error) {
      const text = String(error?.message || error || "");
      if (error?.name === "QuotaExceededError") {
        return "Bu tarayıcıda ajanda için yeterli yer yok. Buluttaki kayıt değişmedi; Yedek bölümünden cihazdaki sürümü indirin.";
      }
      if (error?.code === "42P01" || error?.code === "PGRST205") {
        return "Bulut ajanda tablosu henüz Supabase üzerinde kurulmamış. SQL dosyasını çalıştırana kadar yerel kayıt devam eder.";
      }
      if (text.includes("JWT") || error?.code === "42501") {
        return "Oturum doğrulanamadı. Tekrar giriş yaptıktan sonra bulut senkronu deneyin.";
      }
      if (isCloudConnectionError(error)) {
        return "Bulut bağlantısı kesildi. Cihazdaki kayıt korunuyor; bağlantı geri geldiğinde tekrar denenecek.";
      }
      return text || "Bulut senkron sırasında beklenmeyen bir hata oluştu.";
    }

    function renderCloudSyncStatus() {
      const warning = localSaveError || (failedPlannerBackup ? "Ders planı bu cihaza kaydedilemedi. Sayfayı kapatmadan yedeğini indirin." : cloudSync.lastError);
      document.querySelectorAll("[data-agenda-save-warning]").forEach(box => {
        box.hidden = !warning;
        const message = box.querySelector("[data-save-warning-message]");
        if (message.textContent !== warning) message.textContent = warning;
      });
      const indicator = document.getElementById("agendaSaveStatus");
      if (indicator) {
        const text = warning ? "Kayıt uyarısı" : pendingFormSaves.size ? "Düzenleniyor" : cloudSync.enabled
          ? cloudSync.status : "Cihazda kayıt";
        if (indicator.textContent !== text) indicator.textContent = text;
      }
      const badge = els.cloudSyncBadge;
      if (badge) {
        badge.textContent = cloudSync.status || "Yerel mod";
        badge.className = `badge ${cloudBadgeClass()}`;
      }
      if (els.cloudSyncStatus) {
        els.cloudSyncStatus.textContent = cloudSync.enabled
          ? "Değişiklikler öğretmen hesabına otomatik kaydedilir."
          : "Giriş yapılmazsa veriler bu tarayıcıda kalır.";
      }
      if (els.cloudSyncDetail) {
        els.cloudSyncDetail.textContent = cloudSync.detail || "";
      }
      if (els.cloudBackupStatus) {
        els.cloudBackupStatus.textContent = `${cloudSync.status || "Yerel mod"} · ${cloudSync.detail || "Yerel JSON yedek sistemi çalışmaya devam eder."}`;
      }
      [els.cloudSaveNowBtn, els.cloudSaveNowBtnBackup].forEach((button) => {
        if (button) button.disabled = !cloudSync.enabled || cloudSync.saving || cloudSync.loading || cloudSync.applyingRemote;
      });
      [els.cloudLoadNowBtn, els.cloudLoadNowBtnBackup].forEach((button) => {
        if (button) button.disabled = !cloudSync.enabled || cloudSync.saving || cloudSync.loading || cloudSync.applyingRemote;
      });
    }

    function cloudBadgeClass() {
      if (cloudSync.mode === "ready") return "cloud-ready";
      if (cloudSync.mode === "syncing") return "cloud-syncing";
      if (cloudSync.mode === "error") return "cloud-error";
      return "cloud-local";
    }

    function formatCloudDate(value) {
      const date = value ? new Date(value) : null;
      if (!date || Number.isNaN(date.getTime())) return "Henüz yok";
      return date.toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }

    function formatBytes(value) {
      const bytes = Number(value || 0);
      if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
      if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
      return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
    }

    function ensureAgendaClass(agenda) {
      if (!agenda.classes.length) {
        const classId = uid("class");
        agenda.classes.push({ id: classId, name: "Sınıfım", year: "2025-2026", teacherName: "Kemal Öğretmen" });
      }
      if (!agenda.classes.some((item) => item.id === agenda.activeClassId)) {
        agenda.activeClassId = agenda.classes[0].id;
        return true;
      }
      return false;
    }

    function ensureInitialClass() {
      if (ensureAgendaClass(state)) saveState({ skipCloud: true, preserveTimestamp: true });
      els.examDate.value = today();
      els.manualExamDate.value = today();
      els.manualSubjects.value = "Türkçe, Matematik, Hayat Bilgisi";
      els.examScope.value = "class";
      els.manualExamScope.value = "class";
      els.noteDate.value = today();
      els.meetingDate.value = today();
    }

    function activeClass() {
      return state.classes.find((item) => item.id === state.activeClassId) || null;
    }

    function activeStudents() {
      return state.students
        .filter((student) => student.classId === state.activeClassId)
        .sort((a, b) => naturalStudentKey(a).localeCompare(naturalStudentKey(b), "tr"));
    }

    function activeExams() {
      return state.exams
        .filter((exam) => exam.classId === state.activeClassId && !isBookAssessment(exam))
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    }

    function naturalStudentKey(student) {
      return `${String(student.schoolNo || "").padStart(5, "0")} ${student.firstName || ""} ${student.lastName || ""}`;
    }

    function renderAll() {
      renderClassSelect();
      renderSettings();
      renderDashboard();
      renderAgendaTracking();
      renderStudents();
      renderExams();
      renderBookAssessments();
      renderManualExamSelectors();
      renderSchedule();
      renderWeeklyPlan();
      renderTopClock();
      startClock();
      renderCloudSyncStatus();
      renderLessonPlannerFocus();
      renderCalendar();
      renderUpdateExamSelect();
      renderReportSelectors();
      renderReportOptions();
      updateSubjectPicker();
      buildReport();
      checkDueReminders();
      openLinkedAgendaStudent();
    }

    function openLinkedAgendaStudent() {
      const query = new URLSearchParams(window.location?.search || '');
      const id = query.get('studentId');
      const classId = query.get('classId');
      if (!id || id === openedLinkedStudent || query.get('mobileView') !== 'studentsView') return;
      if (!cloudSync.userId || agendaStorage.getItem(`${STORE_KEY}.owner`) !== cloudSync.userId) return;
      const student = state.students.find(item => item.id === id && item.classId === classId);
      if (!student || !state.classes.some(item => item.id === classId)) return;
      if (classId !== state.activeClassId) {
        if (!canDiscardManualExam()) return;
        resetManualExam();
      }
      state.activeClassId = classId;
      renderClassSelect(); renderStudents(); showView('studentsView');
      openedLinkedStudent = id;
      openStudentDialog(id);
    }

    function renderClassSelect() {
      els.activeClassSelect.innerHTML = state.classes.map((item) => (
        `<option value="${escapeHtml(item.id)}" ${item.id === state.activeClassId ? "selected" : ""}>${escapeHtml(classLabel(item))}</option>`
      )).join("");
      const importClass = els.studentImportClass.value;
      els.studentImportClass.innerHTML = els.activeClassSelect.innerHTML;
      els.studentImportClass.value = state.classes.some(item => item.id === importClass) ? importClass : state.activeClassId;
      if (pendingStudentImport && !state.classes.some(item => item.id === pendingStudentImport.classId)) clearStudentRosterImport();
    }

    function renderSettings() {
      const current = activeClass();
      if (!pendingFormSaves.has("settings")) {
        els.teacherName.value = current?.teacherName || state.teacher?.name || "";
        els.schoolName.value = state.teacher?.schoolName || "";
        els.classYear.value = current?.year || "2025-2026";
        els.className.value = current?.name || "";
      }
      renderTeacherPhoto();
      renderSchoolLogo();
      renderClassManager();
    }

    function classLabel(item) {
      return [item?.name || "Sınıfım", item?.year || ""].filter(Boolean).join(" · ");
    }

    function renderClassManager() {
      if (!els.classListPanel) return;
      els.classListPanel.innerHTML = state.classes.map((item) => {
        const studentCount = state.students.filter((student) => student.classId === item.id).length;
        const examCount = state.exams.filter((exam) => exam.classId === item.id).length;
        const isActive = item.id === state.activeClassId;
        const teacher = item.teacherName || state.teacher?.name || "Öğretmen";
        return `
          <div class="class-manager-row ${isActive ? "active" : ""}">
            <div>
              <strong>${escapeHtml(classLabel(item))}</strong>
              <p>${escapeHtml(teacher)}${state.teacher?.schoolName ? ` · ${escapeHtml(state.teacher.schoolName)}` : ""}</p>
              <div class="class-manager-meta">
                <span class="badge blue">${studentCount} öğrenci</span>
                <span class="badge green">${examCount} sınav</span>
                ${isActive ? `<span class="badge gold">Aktif sınıf</span>` : ""}
              </div>
            </div>
            <div class="class-manager-actions">
              <button class="ghost-btn" data-select-class="${escapeHtml(item.id)}" ${isActive ? "disabled" : ""}>Seç</button>
              <button class="primary-btn" data-edit-class="${escapeHtml(item.id)}">Düzenle</button>
            </div>
          </div>
        `;
      }).join("");
      els.classListPanel.querySelectorAll("[data-select-class]").forEach((button) => {
        button.addEventListener("click", () => selectClassFromPanel(button.dataset.selectClass));
      });
      els.classListPanel.querySelectorAll("[data-edit-class]").forEach((button) => {
        button.addEventListener("click", () => editClassFromPanel(button.dataset.editClass));
      });
    }

    function selectClassFromPanel(classId) {
      if (!state.classes.some((item) => item.id === classId) || classId === state.activeClassId || !finishClassEditing() || !canDiscardManualExam()) return;
      resetManualExam();
      state.activeClassId = classId;
      selectedStudentIds.clear();
      saveState();
      renderAll();
    }

    function editClassFromPanel(classId) {
      showView('dashboardView');
      selectClassFromPanel(classId);
      const settings = els.className?.closest('details');
      if (settings) settings.open = true;
      els.className?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      els.className?.focus();
      els.className?.select();
      toast("Sınıf adını ve yılını panelden düzenleyebilirsiniz.");
    }

    function renderDashboard() {
      const students = activeStudents();
      const exams = activeExams();
      const notes = students.reduce((sum, student) => sum + (student.notes?.length || 0), 0);
      const meetings = students.reduce((sum, student) => sum + (student.meetings?.length || 0), 0);
      const current = activeClass();
      const teacherName = current?.teacherName || state.teacher?.name || "Öğretmenim";
      els.heroGreeting.textContent = `Merhaba, ${teacherName}`;
      els.heroClassBadge.textContent = `${current?.name || "Sınıfım"} · ${current?.year || "Eğitim yılı"}`;
      els.heroTeacherPhoto.innerHTML = teacherAvatarHtml();
      els.statsGrid.innerHTML = [
        statTile("Öğrenci", students.length, "tile-mint"),
        statTile("Sınav / Deneme", exams.length, "tile-sky"),
        statTile("Öğretmen Notu", notes, "tile-peach"),
        statTile("Veli Görüşmesi", meetings, "tile-lavender")
      ].join("");
      renderDashboardBriefing(students, exams);
      renderDashboardTracking(students);

      const recent = exams.slice(0, 5).map((exam) => {
        const count = Object.keys(exam.results || {}).length;
        const avg = totalClassAverage(exam);
        return `<div class="exam-row"><div><h4>${escapeHtml(exam.name)}</h4><p>${formatDate(exam.date)} · ${count} öğrenci · sınıf ort. ${formatPercent(avg)}</p></div><button class="ghost-btn" data-report-exam="${escapeHtml(exam.id)}">Karne</button></div>`;
      }).join("");
      els.recentAcademic.innerHTML = recent || `<div class="empty">Henüz sınav eklenmedi. Excel dosyanızı yükleyince burada sınıf özeti görünecek.</div>`;
      els.recentAcademic.querySelectorAll("[data-report-exam]").forEach((button) => {
        button.addEventListener("click", () => {
          showView("reportsView");
          els.reportExam.value = button.dataset.reportExam;
          updateSubjectPicker();
          buildReport();
        });
      });
      window.KemalAgendaDevelopmentUI?.renderToday();
    }

    function renderDashboardBriefing(students, exams) {
      const now = new Date();
      const todayKey = dateKey(now);
      lastDashboardDay = todayKey;
      const todayEvents = [...calendarEventsForDate(todayKey), ...birthdayEventsForDate(todayKey)].sort(sortCalendarEvents);
      renderDashboardWeek(now);
      const upcomingEvents = [];
      for (let offset = 1; offset <= 7; offset += 1) {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
        const key = dateKey(date);
        [...calendarEventsForDate(key), ...birthdayEventsForDate(key)].forEach((event) => {
          upcomingEvents.push({ ...event, dashboardDate: date });
        });
      }
      upcomingEvents.sort((a, b) => {
        const dateDiff = calendarEventDateTime(a)?.getTime() - calendarEventDateTime(b)?.getTime();
        return Number.isFinite(dateDiff) ? dateDiff : 0;
      });
      const note = document.getElementById('agendaDayNote');
      if (note) {
        const first = todayEvents[0];
        const next = upcomingEvents[0];
        note.textContent = first
          ? [first.time, first.title, first.note?.slice(0, 180)].filter(Boolean).join(' · ') + (todayEvents.length > 1 ? `\n+${todayEvents.length - 1} kayıt` : '')
          : next ? `Bugün kayıt yok.\n${dashboardDateLabel(next.dashboardDate)} · ${next.title}` : 'Bugün takvim kaydı yok.';
      }

      if (els.heroTodayLine) {
        els.heroTodayLine.textContent = now.toLocaleDateString("tr-TR", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric"
        });
      }
      if (els.dashboardTodayLabel) {
        els.dashboardTodayLabel.textContent = now.toLocaleDateString("tr-TR", { day: "2-digit", month: "long" });
      }
      if (els.dashboardTodayAgenda) {
        els.dashboardTodayAgenda.innerHTML = todayEvents.length
          ? todayEvents.slice(0, 4).map((event) => dashboardBriefItemHtml(
            dashboardEventGlyph(event.type),
            event.title,
            [event.time, calendarEventLabel(event.type), event.note].filter(Boolean).join(" · ")
          )).join("")
          : dashboardEmptyHtml("Bugün takvim kaydı yok.");
      }
      if (els.dashboardUpcoming) {
        els.dashboardUpcoming.innerHTML = upcomingEvents.length
          ? upcomingEvents.slice(0, 4).map((event) => dashboardBriefItemHtml(
            dashboardEventGlyph(event.type),
            event.title,
            `${dashboardDateLabel(event.dashboardDate)}${event.time ? ` · ${event.time}` : ""}`
          )).join("")
          : dashboardEmptyHtml("Yaklaşan takvim kaydı yok.");
      }

      const latestExam = exams[0] || null;
      const missingResults = latestExam
        ? students.filter((student) => !latestExam.results?.[student.id]).length
        : 0;
      const missingFamilyContact = students.filter((student) => {
        const family = student.family || {};
        return !family.motherPhone && !family.fatherPhone && !family.backupContactPhone;
      }).length;
      const missingBirthDate = students.filter((student) => !student.birthDate).length;
      const dueReminders = activeCalendarEvents().filter(isReminderDue).length;
      const attentionItems = [];
      if (!students.length) {
        attentionItems.push(["users", "Sınıf listesi bekleniyor", "Öğrenci kaydı yok."]);
      } else {
        if (latestExam && missingResults) attentionItems.push(["chart", `${missingResults} öğrencinin sınav sonucu eksik`, latestExam.name]);
        if (!latestExam) attentionItems.push(["chart", "Henüz sınav eklenmedi", ""]);
        if (missingFamilyContact) attentionItems.push(["user", `${missingFamilyContact} öğrencide veli telefonu yok`, ""]);
        if (missingBirthDate) attentionItems.push(["calendar", `${missingBirthDate} öğrencide doğum tarihi yok`, ""]);
        if (dueReminders) attentionItems.unshift(["bell", `${dueReminders} hatırlatıcının zamanı geldi`, ""]);
      }
      if (els.dashboardAttention) {
        els.dashboardAttention.innerHTML = attentionItems.length
          ? attentionItems.slice(0, 4).map((item) => dashboardBriefItemHtml(item[0], item[1], item[2])).join("")
          : dashboardEmptyHtml("Takip gerektiren eksik görünmüyor. Sınıf kayıtlarınız düzenli.");
      }

    }

    function renderDashboardWeek(now) {
      if (!els.dashboardWeek) return;
      const monday = parseDateValue(calendarMondayKey(now));
      const current = dateKey(now);
      els.dashboardWeek.innerHTML = Array.from({ length: 7 }, (_, offset) => {
        const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + offset);
        const key = dateKey(date);
        const count = calendarEventsForDate(key).length + birthdayEventsForDate(key).length;
        const label = `${date.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}, ${count} kayıt`;
        return `<button type="button" data-agenda-date="${key}" ${key === current ? 'aria-current="date"' : ''} aria-label="${escapeHtml(label)}"><span>${date.toLocaleDateString("tr-TR", { weekday: "short" })}</span><strong>${date.getDate()}</strong><i aria-hidden="true" ${count ? 'class="has-event"' : ''}></i></button>`;
      }).join("");
    }

    function bindAgendaDesk() {
      const app = document.querySelector('.app');
      const sidebar = document.getElementById('agendaSidebar');
      const toggle = document.getElementById('agendaMenuToggle');
      const pin = document.getElementById('agendaMenuPin');
      const close = document.getElementById('agendaMenuClose');
      const backdrop = document.getElementById('agendaMenuBackdrop');
      const desktop = window.matchMedia?.('(min-width:1021px)');
      if (desktop && !document.documentElement.classList.contains('kemal-native')) {
        sidebar.querySelectorAll('.nav [data-view]').forEach(button => { button.title = button.textContent.trim(); });
        let pinned = agendaPreference('menu-pinned') === 'yes';
        let open = false;
        const render = () => {
          const fixed = desktop.matches && pinned;
          const drawer = !desktop.matches && open;
          app.dataset.menuPinned = String(fixed);
          app.dataset.menuOpen = String(open || fixed);
          toggle.setAttribute('aria-expanded', String(open || fixed));
          pin.setAttribute('aria-pressed', String(fixed));
          pin.title = fixed ? 'Menü sabitlemesini kaldır' : 'Menüyü sabitle';
          pin.setAttribute('aria-label', pin.title);
          sidebar.inert = !desktop.matches && !open;
          backdrop.hidden = !drawer;
          app.querySelector('main').inert = drawer;
        };
        const dismiss = (focus = false) => {
          open = false;
          render();
          if (focus) toggle.focus();
        };
        agendaMenu = { afterNavigation: () => dismiss(!desktop.matches && open) };
        pin.addEventListener('click', () => {
          pinned = !pinned;
          setAgendaPreference('menu-pinned', pinned ? 'yes' : 'no');
          render();
        });
        toggle.addEventListener('click', () => {
          if (desktop.matches && pinned) {
            pinned = false;
            setAgendaPreference('menu-pinned', 'no');
            dismiss();
            return;
          }
          open = !open;
          render();
          if (open) (desktop.matches ? pin : close).focus();
        });
        sidebar.addEventListener('pointerenter', event => {
          if (desktop.matches && event.pointerType === 'mouse') { open = true; render(); }
        });
        sidebar.addEventListener('pointerleave', () => {
          if (desktop.matches && !sidebar.contains(document.activeElement)) dismiss();
        });
        sidebar.addEventListener('focusin', () => {
          if (desktop.matches) { open = true; render(); }
        });
        sidebar.addEventListener('focusout', event => {
          if (desktop.matches && !sidebar.contains(event.relatedTarget) && !sidebar.matches(':hover')) dismiss();
        });
        close.addEventListener('click', () => dismiss(true));
        backdrop.addEventListener('click', () => dismiss(true));
        desktop.addEventListener?.('change', () => dismiss());
        document.addEventListener('keydown', event => {
          if (!open || event.defaultPrevented || document.querySelector('dialog[open]')) return;
          if (event.key === 'Escape') { event.preventDefault(); dismiss(true); return; }
          if (desktop.matches || event.key !== 'Tab') return;
          const items = Array.from(sidebar.querySelectorAll('a[href], button:not([disabled])')).filter(item => item.getClientRects().length);
          if (!items.length) return;
          if (!sidebar.contains(document.activeElement) || (event.shiftKey ? document.activeElement === items[0] : document.activeElement === items.at(-1))) {
            event.preventDefault();
            (event.shiftKey ? items.at(-1) : items[0]).focus();
          }
        });
        render();
      }
      document.getElementById('agendaTodayNoteBtn')?.addEventListener('click', () => {
        showView('calendarView');
        selectCalendarDate(today());
      });
      const city = document.getElementById('agendaWeatherCity');
      if (!city) return;
      city.insertAdjacentHTML('beforeend', Object.keys(agendaWeatherCities).sort((a, b) => a.localeCompare(b, 'tr')).map(name =>
        `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join(''));
      city.value = agendaPreference('weather-city');
      city.addEventListener('change', () => {
        setAgendaPreference('weather-city', city.value);
        void refreshAgendaWeather(true);
      });
      void refreshAgendaWeather(true);
    }

    function agendaPreference(key) {
      try { return localStorage.getItem(`kemalOgretmenAjandasi.ui.${key}`) || ''; } catch { return ''; }
    }

    function setAgendaPreference(key, value) {
      try { localStorage.setItem(`kemalOgretmenAjandasi.ui.${key}`, value); } catch { /* UI preference only */ }
    }

    const agendaWeatherCities = {
      Adana:[37,35.3], Adıyaman:[37.8,38.3], Afyonkarahisar:[38.8,30.5], Ağrı:[39.7,43.1], Aksaray:[38.4,34],
      Amasya:[40.7,35.8], Ankara:[39.9,32.9], Antalya:[36.9,30.7], Ardahan:[41.1,42.7], Artvin:[41.2,41.8],
      Aydın:[37.8,27.8], Balıkesir:[39.7,27.9], Bartın:[41.6,32.3], Batman:[37.9,41.1], Bayburt:[40.3,40.2],
      Bilecik:[40.1,30], Bingöl:[38.9,40.5], Bitlis:[38.4,42.1], Bolu:[40.7,31.6], Burdur:[37.7,30.3],
      Bursa:[40.2,29.1], Çanakkale:[40.1,26.4], Çankırı:[40.6,33.6], Çorum:[40.6,35], Denizli:[37.8,29.1],
      Diyarbakır:[37.9,40.2], Düzce:[40.8,31.2], Edirne:[41.7,26.6], Elazığ:[38.7,39.2], Erzincan:[39.7,39.5],
      Erzurum:[39.9,41.3], Eskişehir:[39.8,30.5], Gaziantep:[37.1,37.4], Giresun:[40.9,38.4], Gümüşhane:[40.5,39.5],
      Hakkâri:[37.6,43.7], Hatay:[36.2,36.2], Iğdır:[39.9,44.1], Isparta:[37.8,30.6], İstanbul:[41,29],
      İzmir:[38.4,27.1], Kahramanmaraş:[37.6,36.9], Karabük:[41.2,32.6], Karaman:[37.2,33.2], Kars:[40.6,43.1],
      Kastamonu:[41.4,33.8], Kayseri:[38.7,35.5], Kırıkkale:[39.8,33.5], Kırklareli:[41.7,27.2], Kırşehir:[39.1,34.2],
      Kilis:[36.7,37.1], Kocaeli:[40.8,29.9], Konya:[37.9,32.5], Kütahya:[39.4,30], Malatya:[38.4,38.3],
      Manisa:[38.6,27.4], Mardin:[37.3,40.7], Mersin:[36.8,34.6], Muğla:[37.2,28.4], Muş:[38.7,41.5],
      Nevşehir:[38.6,34.7], Niğde:[38,34.7], Ordu:[41,37.9], Osmaniye:[37.1,36.2], Rize:[41,40.5],
      Sakarya:[40.8,30.4], Samsun:[41.3,36.3], Siirt:[37.9,41.9], Sinop:[42,35.2], Sivas:[39.7,37],
      Şanlıurfa:[37.2,38.8], Şırnak:[37.5,42.5], Tekirdağ:[41,27.5], Tokat:[40.3,36.6], Trabzon:[41,39.7],
      Tunceli:[39.1,39.5], Uşak:[38.7,29.4], Van:[38.5,43.4], Yalova:[40.7,29.3], Yozgat:[39.8,34.8], Zonguldak:[41.5,31.8]
    };

    // Hava durumu: önce sitenin kendi tahmin servisi (MET Norway), olmazsa Open-Meteo yedeği.
    // Yerel önizlemede (localhost, dosya, uygulama) canlı sitenin servisi kullanılır.
    const AGENDA_SITE_ORIGIN = 'https://kemalogretmenim.com.tr';
    function agendaWeatherEndpoint(lat, lon) {
      const host = window.location.hostname || '';
      const local = window.location.protocol === 'file:' || document.documentElement.classList.contains('kemal-native') ||
        /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(host) || host.endsWith('.local');
      return `${local ? AGENDA_SITE_ORIGIN : ''}/.netlify/functions/agenda-weather?lat=${lat}&lon=${lon}`;
    }
    function agendaWeatherSymbolFromWmo(code, isDay) {
      const n = Number(code), d = isDay === 0 ? 'night' : 'day';
      if (n === 0) return `clearsky_${d}`;
      if (n === 1) return `fair_${d}`;
      if (n === 2) return `partlycloudy_${d}`;
      if (n === 3) return 'cloudy';
      if (n === 45 || n === 48) return 'fog';
      if ([56, 57, 66, 67].includes(n)) return 'sleet';
      if ((n >= 71 && n <= 77) || n === 85 || n === 86) return 'snow';
      if (n >= 95) return 'rainandthunder';
      if ((n >= 51 && n <= 65) || (n >= 80 && n <= 82)) return n === 61 || n === 51 || n === 53 || n === 80 ? 'lightrain' : 'rain';
      return '';
    }
    async function fetchAgendaForecast(lat, lon) {
      try {
        const response = await fetch(agendaWeatherEndpoint(lat, lon), { credentials: 'omit', signal: AbortSignal.timeout(7000) });
        if (!response.ok) throw new Error('Forecast unavailable');
        const value = await response.json();
        if (!Number.isFinite(value.temperature)) throw new Error('Temperature unavailable');
        return { ...value, source: 'met' };
      } catch {
        const query = new URLSearchParams({ latitude: String(lat), longitude: String(lon), timezone: 'Europe/Istanbul', forecast_days: '1',
          current: 'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m',
          daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max' });
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, { credentials: 'omit', signal: AbortSignal.timeout(7000) });
        if (!response.ok) throw new Error('Forecast unavailable');
        const data = await response.json();
        const temperature = data.current?.temperature_2m;
        if (!Number.isFinite(temperature)) throw new Error('Temperature unavailable');
        return { temperature, symbol: agendaWeatherSymbolFromWmo(data.current.weather_code, data.current.is_day),
          feels: data.current.apparent_temperature, wind: data.current.wind_speed_10m,
          min: data.daily?.temperature_2m_min?.[0], max: data.daily?.temperature_2m_max?.[0],
          rain: data.daily?.precipitation_probability_max?.[0], source: 'open-meteo' };
      }
    }
    function agendaWeatherLabel(symbol) {
      symbol = String(symbol || '');
      return /thunder/.test(symbol) ? 'Gök gürültülü' : /snow/.test(symbol) ? 'Karlı' : /sleet/.test(symbol) ? 'Karla karışık yağmur' :
        /lightrain/.test(symbol) ? 'Hafif yağmurlu' : /rain/.test(symbol) ? 'Yağmurlu' : /fog/.test(symbol) ? 'Sisli' :
          /partlycloudy/.test(symbol) ? 'Parçalı bulutlu' : /cloudy/.test(symbol) ? 'Bulutlu' : /fair/.test(symbol) ? 'Az bulutlu' :
            /clearsky/.test(symbol) ? 'Açık' : '';
    }

    async function refreshAgendaWeather(force = false) {
      const display = document.getElementById('agendaWeather');
      const city = document.getElementById('agendaWeatherCity')?.value;
      if (!display || (!force && (!city || Date.now() - weatherUpdatedAt < 30 * 60000))) return;
      const request = ++weatherRequest;
      const publish = detail => { window.kemalAgendaWeatherLast = detail; document.dispatchEvent(new CustomEvent('kemal-agenda-weather', { detail })); };
      if (!Object.hasOwn(agendaWeatherCities, city)) {
        display.textContent = 'Şehir seçilmedi.';
        publish({ status: 'nocity' });
        return;
      }
      const [lat, lon] = agendaWeatherCities[city];
      display.textContent = 'Tahmin yükleniyor…';
      publish({ status: 'loading', city });
      weatherUpdatedAt = Date.now();
      try {
        const forecast = await fetchAgendaForecast(lat, lon);
        if (request !== weatherRequest) return;
        const conditions = agendaWeatherLabel(forecast.symbol);
        display.textContent = `${Math.round(forecast.temperature)} °C${conditions ? ' · ' + conditions : ''}`;
        publish({ status: 'ok', city, conditions, ...forecast });
      } catch {
        if (request !== weatherRequest) return;
        weatherUpdatedAt = Date.now() - 25 * 60000; // 5 dakika sonra yeniden dene
        display.textContent = 'Hava durumu alınamadı.';
        publish({ status: 'error', city });
      }
    }

    function bindAgendaTracking() {
      if (!els.agendaTaskForm) return;
      els.attendanceDate.value = today();
      document.querySelectorAll("[data-open-tracking], [data-tracking-tab]").forEach(button => button.addEventListener("click", () => {
        trackingTab = button.dataset.openTracking || button.dataset.trackingTab;
        if (button.dataset.openTracking) {
          if (trackingTab === "attendance") els.attendanceDate.value = today();
          showView("trackingView");
        } else renderAgendaTracking();
      }));
      document.querySelectorAll("[data-open-task]").forEach(button => button.addEventListener("click", () => openAgendaTask()));
      document.querySelector("[data-today-lessons]")?.addEventListener("click", () => {
        setLessonPlannerFocusDate(today());
        showView("scheduleView");
      });
      for (const list of [els.dashboardTasks, els.agendaTaskList]) {
        list.addEventListener("change", event => {
          const checkbox = event.target.closest("[data-task-check]");
          const task = activeAgendaTasks().find(item => item.id === checkbox?.dataset.taskCheck);
          if (!task) return;
          if (!commitAgendaTracking("teacherTasks", state.teacherTasks.map(item => item === task ? { ...task, done: checkbox.checked } : item))) {
            checkbox.checked = Boolean(task.done);
            return;
          }
          (Array.from(list.querySelectorAll("[data-task-check]")).find(input => input.dataset.taskCheck === task.id) || list.querySelector("[data-task-check]") || list.parentElement.querySelector("button")).focus();
        });
        list.addEventListener("click", event => {
          const button = event.target.closest("[data-edit-task]");
          if (button) openAgendaTask(button.dataset.editTask);
        });
      }
      els.dashboardWeek.addEventListener("click", event => {
        const day = event.target.closest("[data-agenda-date]");
        if (!day) return;
        showView("calendarView");
        selectCalendarDate(day.dataset.agendaDate);
        els.selectedDayTitle?.scrollIntoView({ block: "center" });
      });
      els.agendaTaskFilter.addEventListener("change", renderAgendaTracking);
      els.agendaTaskClose.addEventListener("click", () => els.agendaTaskDialog.close());
      els.agendaTaskForm.addEventListener("submit", event => { event.preventDefault(); saveAgendaTask(); });
      els.agendaTaskDelete.addEventListener("click", deleteAgendaTask);
      bindAttendanceControls();
    }

    function bindAttendanceControls() {
      els.attendanceBulkStatus.innerHTML = attendanceOptions("present");
      for (const select of [els.attendanceBulkStatus, els.attendanceBulkScope]) {
        select.addEventListener("change", () => updateAttendanceBulkButton());
      }
      try {
        const preferences = JSON.parse(agendaStorage.getItem(ATTENDANCE_DISPLAY_KEY) || "{}");
        if (attendanceLayouts.includes(preferences?.layout)) attendanceLayout = preferences.layout;
        els.attendanceSort.value = preferences?.sort === "name" ? "name" : "number";
      } catch { /* The current view still works without browser preferences. */ }
      const changeDisplay = () => {
        try { agendaStorage.setItem(ATTENDANCE_DISPLAY_KEY, JSON.stringify({ layout: attendanceLayout, sort: els.attendanceSort.value })); } catch {}
        renderAgendaTracking();
      };
      document.querySelectorAll("[data-attendance-layout]").forEach(button => button.addEventListener("click", () => {
        attendanceLayout = button.dataset.attendanceLayout;
        changeDisplay();
      }));
      els.attendanceSort.addEventListener("change", changeDisplay);
      els.attendanceDate.addEventListener("change", renderAgendaTracking);
      els.attendanceToday.addEventListener("click", () => { els.attendanceDate.value = today(); renderAgendaTracking(); });
      els.attendanceList.addEventListener("change", event => {
        const select = event.target.closest("[data-attendance-student]");
        if (!select || !activeStudents().some(student => student.id === select.dataset.attendanceStudent)) return;
        const id = select.dataset.attendanceStudent;
        const marks = attendanceForDate(attendanceDateKey());
        const previous = marks.get(id) || "";
        if (select.value === previous) return;
        if (Object.hasOwn(attendanceStatuses, select.value)) marks.set(id, select.value);
        else marks.delete(id);
        if (!saveAttendance(marks)) select.value = previous;
        else Array.from(els.attendanceList.querySelectorAll("select")).find(input => input.dataset.attendanceStudent === id)?.focus({ preventScroll: true });
      });
      els.attendanceMarkAll.addEventListener("click", applyBulkAttendance);
      els.attendanceExport.addEventListener("click", exportAttendance);
      els.attendanceSave.addEventListener("click", () => {
        const marks = attendanceForDate(attendanceDateKey());
        if (marks.size && saveAttendance(marks, { confirm: true })) toast("Yoklama bu cihaza kaydedildi.");
      });
    }

    function activeAgendaTasks() {
      return state.teacherTasks.filter(item => item.classId === state.activeClassId).sort((a, b) =>
        Number(Boolean(a.done)) - Number(Boolean(b.done)) || String(a.due || "9999").localeCompare(String(b.due || "9999")));
    }

    function taskRowHtml(task) {
      const title = escapeHtml(task.title);
      const overdue = !task.done && task.due && task.due < today();
      const date = task.due ? (task.due === today() ? "Bugün" : formatDate(task.due)) : "";
      const category = Object.hasOwn(taskTypes, task.type) ? taskTypes[task.type] : taskTypes.other;
      return `<div class="agenda-task-row ${task.done ? 'done' : ''}">
        <label class="agenda-task-check"><input type="checkbox" data-task-check="${escapeHtml(task.id)}" aria-label="${title}: tamamlandı" ${task.done ? 'checked' : ''}></label>
        <div><strong>${title}</strong><small>${category}${date ? ` · <span${overdue ? ' class="agenda-overdue"' : ''}>${overdue ? 'Gecikti: ' : ''}${escapeHtml(date)}</span>` : ''}</small>${task.note ? `<p>${escapeHtml(task.note)}</p>` : ''}</div>
        <button type="button" class="icon-btn" data-edit-task="${escapeHtml(task.id)}" title="Görevi düzenle" aria-label="Görevi düzenle: ${title}"><span data-ui-icon="pen" aria-hidden="true"></span></button>
      </div>`;
    }

    function openAgendaTask(id) {
      const task = id ? activeAgendaTasks().find(item => item.id === id) : null;
      if (!activeClass() || (id && !task)) return;
      taskDraft = { id: task?.id, classId: state.activeClassId, owner: cloudSync.userId };
      els.agendaTaskHeading.textContent = task ? "Görevi düzenle" : "Yeni görev";
      els.agendaTaskSubmit.textContent = task ? "Değişiklikleri uygula" : "Görev ekle";
      els.agendaTaskDelete.hidden = !task;
      els.agendaTaskTitle.value = task?.title || "";
      els.agendaTaskType.value = task?.type || "prep";
      els.agendaTaskDue.value = task?.due || "";
      els.agendaTaskNote.value = task?.note || "";
      els.agendaTaskDialog.showModal();
      els.agendaTaskTitle.focus();
    }

    function validTaskDraft() {
      return taskDraft?.classId === state.activeClassId && taskDraft.owner === cloudSync.userId;
    }

    function saveAgendaTask() {
      if (!validTaskDraft()) { toast("Sınıf veya hesap değişti. Görevi yeniden açın."); return; }
      const title = els.agendaTaskTitle.value.trim();
      if (!title) { toast("Bir görev adı girin."); els.agendaTaskTitle.focus(); return; }
      const existing = activeAgendaTasks().find(item => item.id === taskDraft.id);
      if (taskDraft.id && !existing) { toast("Görev artık bulunamıyor."); return; }
      const task = { ...existing, id: existing?.id || uid("task"), classId: taskDraft.classId,
        title, type: els.agendaTaskType.value, due: els.agendaTaskDue.value, note: els.agendaTaskNote.value.trim(), done: Boolean(existing?.done) };
      const tasks = existing ? state.teacherTasks.map(item => item === existing ? task : item) : [...state.teacherTasks, task];
      if (commitAgendaTracking("teacherTasks", tasks)) els.agendaTaskDialog.close();
    }

    function deleteAgendaTask() {
      if (!validTaskDraft()) return;
      const task = activeAgendaTasks().find(item => item.id === taskDraft.id);
      if (!task || !confirm(`“${task.title}” görevi silinsin mi?`)) return;
      if (commitAgendaTracking("teacherTasks", state.teacherTasks.filter(item => item !== task))) els.agendaTaskDialog.close();
    }

    function attendanceDateKey() {
      return els.attendanceDate.value || today();
    }

    function attendanceRecord(date) {
      return state.attendanceRecords.find(item => item.classId === state.activeClassId && item.date === date);
    }

    function attendanceConfirmedAt(date) {
      const value = attendanceRecord(date)?.confirmedAt;
      return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : "";
    }

    function attendanceForDate(date) {
      const row = attendanceRecord(date);
      return new Map((row?.marks || []).filter(mark => Array.isArray(mark) && typeof mark[0] === "string" && typeof mark[1] === "string" && Object.hasOwn(attendanceStatuses, mark[1])));
    }

    function attendanceOptions(selected) {
      return Object.entries(attendanceStatuses).map(([key, label]) => `<option value="${key}" ${selected === key ? 'selected' : ''}>${label}</option>`).join("");
    }

    function bulkAttendanceTargets(marks, students) {
      const status = els.attendanceBulkStatus.value;
      const all = els.attendanceBulkScope.value === "all";
      return Object.hasOwn(attendanceStatuses, status)
        ? students.filter(student => marks.get(student.id) !== status && (all || !marks.has(student.id))) : [];
    }

    function updateAttendanceBulkButton(marks = attendanceForDate(attendanceDateKey()), students = activeStudents()) {
      els.attendanceMarkAll.disabled = !bulkAttendanceTargets(marks, students).length;
    }

    function applyBulkAttendance() {
      const marks = attendanceForDate(attendanceDateKey());
      const targets = bulkAttendanceTargets(marks, activeStudents());
      if (!targets.length) return;
      const status = els.attendanceBulkStatus.value;
      const label = attendanceStatuses[status];
      const overwritten = targets.filter(student => marks.has(student.id)).length;
      if (overwritten && !confirm(`Daha önce işaretlenmiş ${overwritten} öğrencinin durumu “${label}” olarak değiştirilecek. Devam edilsin mi?`)) return;
      for (const student of targets) marks.set(student.id, status);
      if (saveAttendance(marks)) {
        toast(`${targets.length} öğrenci “${label}” olarak işaretlendi.`);
        els.attendanceSave.focus({ preventScroll: true });
      }
    }

    function attendanceStudents() {
      const byNumber = els.attendanceSort?.value !== "name";
      return activeStudents().sort((a, b) => {
        if (byNumber) {
          const left = cleanCell(a.schoolNo), right = cleanCell(b.schoolNo);
          const compare = Number(!left) - Number(!right) || attendanceCollator.compare(left, right);
          if (compare) return compare;
        }
        return attendanceCollator.compare(fullName(a), fullName(b));
      });
    }

    function saveAttendance(marks, options = {}) {
      const classId = state.activeClassId, date = attendanceDateKey();
      if (!activeClass() || !isDateKey(date)) return false;
      const records = state.attendanceRecords.filter(item => item.classId !== classId || item.date !== date);
      if (marks.size) records.push({ classId, date, marks: Array.from(marks), ...(options.confirm ? { confirmedAt: new Date().toISOString() } : {}) });
      return commitAgendaTracking("attendanceRecords", records);
    }

    function commitAgendaTracking(key, value) {
      const previous = state[key];
      state[key] = value;
      if (!saveState()) {
        state[key] = previous;
        if (key === "attendanceRecords") updateAttendanceSaveStatus(attendanceDateKey(), false);
        return false;
      }
      renderAgendaTracking();
      renderDashboardTracking();
      return true;
    }

    function renderDashboardTracking(students = activeStudents()) {
      if (!els.dashboardTasks) return;
      const open = activeAgendaTasks().filter(task => !task.done);
      els.dashboardTaskCount.textContent = `${open.length} bekleyen görev`;
      els.dashboardTasks.innerHTML = open.length ? open.slice(0, 3).map(taskRowHtml).join("") : dashboardEmptyHtml("Bekleyen görev yok.");
      const marks = attendanceForDate(today());
      const marked = students.filter(student => marks.has(student.id)).length;
      const confirmed = attendanceConfirmedAt(today());
      els.dashboardAttendance.textContent = !students.length ? "Bu sınıfta öğrenci yok." : confirmed
        ? `${marked} / ${students.length} öğrenci · Yoklama kaydedildi` : `${marked} / ${students.length} öğrenci işaretlendi`;
    }

    function renderAgendaTracking() {
      if (!els.agendaTaskPane || !document.getElementById("trackingView").classList.contains("active")) return;
      const attendance = trackingTab === "attendance";
      els.agendaAttendancePane.hidden = !attendance;
      els.agendaTaskPane.hidden = attendance;
      document.querySelectorAll("[data-tracking-tab]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.trackingTab === trackingTab)));
      if (!attendance) {
        const filter = els.agendaTaskFilter.value;
        const tasks = activeAgendaTasks().filter(task => filter === "all" || Boolean(task.done) === (filter === "done"));
        els.agendaTaskList.innerHTML = tasks.length ? tasks.map(taskRowHtml).join("") : dashboardEmptyHtml(filter === "done" ? "Tamamlanan görev yok." : filter === "open" ? "Bekleyen görev yok." : "Henüz görev eklenmedi.");
        return;
      }
      renderAttendance();
    }

    function renderAttendance() {
      const date = attendanceDateKey(), students = attendanceStudents(), marks = attendanceForDate(date);
      const summaryLabels = { ...attendanceStatuses, pending: "İşaretlenmedi" };
      const counts = Object.fromEntries(Object.keys(summaryLabels).map(key => [key, 0]));
      students.forEach(student => counts[marks.get(student.id) || "pending"]++);
      els.attendanceSummary.innerHTML = Object.entries(summaryLabels).map(([key, label]) =>
        `<span data-attendance-status="${key}"><strong>${counts[key]}</strong> ${label}</span>`).join("");
      updateAttendanceBulkButton(marks, students);
      const hasMarks = counts.pending < students.length;
      els.attendanceExport.disabled = !hasMarks;
      els.attendanceSave.disabled = !hasMarks;
      updateAttendanceSaveStatus(date, hasMarks);
      document.querySelectorAll("[data-attendance-layout]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.attendanceLayout === attendanceLayout)));
      els.attendanceList.dataset.layout = attendanceLayout;
      els.attendanceList.innerHTML = students.length ? students.map(student => {
        const status = marks.get(student.id) || "";
        const name = escapeHtml(fullName(student));
        const photo = attendanceLayout === "photos" ? `<span class="agenda-attendance-avatar avatar" aria-hidden="true">${avatarHtml(student, { lazy: true })}</span>` : "";
        return `<label class="agenda-attendance-row" data-attendance-status="${status}"><span class="agenda-attendance-identity">${photo}<span><strong>${name}</strong>${student.schoolNo ? `<small>No. ${escapeHtml(student.schoolNo)}</small>` : ''}</span></span>
          <select data-attendance-student="${escapeHtml(student.id)}" data-attendance-status="${status}" aria-label="${name}: yoklama durumu"><option value="">İşaretlenmedi</option>${attendanceOptions(status)}</select></label>`;
      }).join("") : dashboardEmptyHtml("Bu sınıfta henüz öğrenci yok.");
    }

    function updateAttendanceSaveStatus(date, hasMarks) {
      const confirmedAt = attendanceConfirmedAt(date);
      const saved = !localSaveError && hasMarks && Boolean(confirmedAt);
      const message = localSaveError ? "Kayıt uyarısını kontrol edin." : saved ? `Cihaza kaydedildi · ${formatCloudDate(confirmedAt)}` : hasMarks ? "İşaretler bu cihazda otomatik saklanıyor." : "";
      els.attendanceSaveStatus.dataset.confirmed = String(saved);
      if (els.attendanceSaveStatus.textContent !== message) els.attendanceSaveStatus.textContent = message;
    }

    function exportAttendance() {
      if (!window.XLSX) { toast("Excel aracı yüklenemedi."); return; }
      const date = attendanceDateKey(), marks = attendanceForDate(date);
      const rows = [["Sınıf", classLabel(activeClass()), "Tarih", date], ["Okul no", "Öğrenci", "Durum"],
        ...attendanceStudents().map(student => [student.schoolNo || "", fullName(student), attendanceStatuses[marks.get(student.id)] || "İşaretlenmedi"])];
      const book = XLSX.utils.book_new();
      const sheet = XLSX.utils.aoa_to_sheet(rows);
      sheet['!cols'] = [{ wch: 18 }, { wch: 36 }, { wch: 20 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(book, sheet, "Yoklama");
      downloadBlob(new Blob([XLSX.write(book, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `yoklama-${safeFileName(activeClass()?.name || 'sinif')}-${date}.xlsx`);
    }

    function dashboardEventGlyph(type) {
      return ({ birthday: "sparkle", exam: "chart", meeting: "users", reminder: "bell", meb: "calendar", holiday: "calendar", special: "bookmark" })[type] || "clipboard";
    }

    function dashboardBriefItemHtml(icon, title, detail) {
      return `
        <div class="dashboard-brief-item">
          <span class="dashboard-brief-icon" data-ui-icon="${escapeHtml(icon)}" aria-hidden="true"></span>
          <span><strong>${escapeHtml(title || "Kayıt")}</strong>${detail ? `<small>${escapeHtml(detail)}</small>` : ''}</span>
        </div>
      `;
    }

    function dashboardEmptyHtml(message) {
      return `<div class="dashboard-empty">${escapeHtml(message)}</div>`;
    }

    function dashboardDateLabel(date) {
      if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "Tarih yok";
      return date.toLocaleDateString("tr-TR", { weekday: "short", day: "2-digit", month: "short" });
    }

    function renderTeacherPhoto() {
      const html = teacherAvatarHtml();
      els.teacherPhotoPreview.innerHTML = html;
      els.heroTeacherPhoto.innerHTML = html;
    }

    function renderSchoolLogo() {
      els.schoolLogoPreview.innerHTML = state.teacher?.schoolLogo ? `<img src="${escapeHtml(safeImageSource(state.teacher.schoolLogo))}" alt="">` : "Logo";
    }

    function teacherAvatarHtml() {
      if (state.teacher?.photo) return `<img src="${escapeHtml(safeImageSource(state.teacher.photo))}" alt="">`;
      return "KÖ";
    }

    function systemLogoHtml() {
      const source = document.getElementById("agendaBrandLogo")?.src || SYSTEM_LOGO_SRC;
      return `<img data-agenda-brand-logo src="${escapeHtml(source)}" alt="Kemal Öğretmenim logosu">`;
    }

    function statTile(label, value, cls) {
      return `<div class="stat-tile ${cls}"><span>${escapeHtml(label)}</span><b>${escapeHtml(String(value))}</b></div>`;
    }

    function renderStudents() {
      const query = normalize(els.studentSearch.value || "");
      const students = activeStudents().filter((student) => {
        const haystack = normalize(`${student.schoolNo || ""} ${student.firstName || ""} ${student.lastName || ""}`);
        return haystack.includes(query);
      });
      const visibleIds = new Set(students.map((student) => student.id));
      Array.from(selectedStudentIds).forEach((id) => {
        if (!state.students.some((student) => student.id === id && student.classId === state.activeClassId)) selectedStudentIds.delete(id);
      });
      els.studentGrid.innerHTML = students.map(studentCard).join("") || `<div class="empty">Bu sınıfta öğrenci yok. Excel yükleyerek veya elle ekleyerek başlayabilirsiniz.</div>`;
      els.studentGrid.querySelectorAll("[data-open-student]").forEach((button) => {
        button.addEventListener("click", () => openStudentDialog(button.dataset.openStudent));
      });
      els.studentGrid.querySelectorAll("[data-select-student]").forEach((checkbox) => {
        checkbox.addEventListener("change", () => {
          if (checkbox.checked) selectedStudentIds.add(checkbox.dataset.selectStudent);
          else selectedStudentIds.delete(checkbox.dataset.selectStudent);
          updateStudentBulkControls(visibleIds);
          checkbox.closest(".student-card")?.classList.toggle("selected", checkbox.checked);
        });
      });
      updateStudentBulkControls(visibleIds);
    }

    // Uzun ad/soyadlar kartın dışına taşmasın: en uzun kelimeye göre yazı küçülür, yine sığmazsa satır kırılır.
    function studentNameSize(student) {
      const longest = Math.max(0, ...fullName(student).split(' ').map(word => word.length));
      return longest >= 18 ? 'student-name name-xxl' : longest >= 15 ? 'student-name name-xl' : longest >= 12 ? 'student-name name-long' : 'student-name';
    }

    function studentCard(student) {
      const examCount = activeExams().filter((exam) => exam.results?.[student.id]).length;
      const noteCount = student.notes?.length || 0;
      const selected = selectedStudentIds.has(student.id);
      return `
        <div class="student-card ${selected ? "selected" : ""}">
          <input class="student-select" type="checkbox" data-select-student="${escapeHtml(student.id)}" ${selected ? "checked" : ""} aria-label="${escapeHtml(fullName(student))} seç">
          <button class="student-open" data-open-student="${escapeHtml(student.id)}">
            <div class="avatar">${avatarHtml(student)}</div>
            <div class="student-card-text">
              <strong class="${studentNameSize(student)}" title="${escapeHtml(fullName(student))}">${escapeHtml(fullName(student))}</strong>
              <p>${student.schoolNo ? `Okul No: ${escapeHtml(String(student.schoolNo))}` : "Okul numarası yok"}</p>
              <div class="badges">
                <span class="badge blue">${examCount} sınav</span>
                <span class="badge green">${noteCount} not</span>
              </div>
            </div>
          </button>
        </div>
      `;
    }

    function updateStudentBulkControls(visibleIds = new Set(activeStudents().map((student) => student.id))) {
      const selectedVisibleCount = Array.from(selectedStudentIds).filter((id) => visibleIds.has(id)).length;
      const selectedCount = selectedStudentIds.size;
      els.selectedStudentCount.textContent = `${selectedCount} öğrenci seçili`;
      els.deleteSelectedStudentsBtn.disabled = selectedCount === 0;
      els.clearStudentSelectionBtn.disabled = selectedCount === 0;
      els.selectAllStudents.checked = visibleIds.size > 0 && selectedVisibleCount === visibleIds.size;
      els.selectAllStudents.indeterminate = selectedVisibleCount > 0 && selectedVisibleCount < visibleIds.size;
    }

    function toggleSelectAllStudents() {
      const visibleStudents = activeStudents().filter((student) => {
        const query = normalize(els.studentSearch.value || "");
        const haystack = normalize(`${student.schoolNo || ""} ${student.firstName || ""} ${student.lastName || ""}`);
        return haystack.includes(query);
      });
      visibleStudents.forEach((student) => {
        if (els.selectAllStudents.checked) selectedStudentIds.add(student.id);
        else selectedStudentIds.delete(student.id);
      });
      renderStudents();
    }

    function clearStudentSelection() {
      selectedStudentIds.clear();
      renderStudents();
    }

    function deleteSelectedStudents() {
      const ids = Array.from(selectedStudentIds);
      if (!ids.length) return;
      const names = ids
        .map((id) => state.students.find((student) => student.id === id))
        .filter(Boolean)
        .map(fullName);
      const preview = names.slice(0, 6).join(", ");
      const more = names.length > 6 ? ` ve ${names.length - 6} öğrenci daha` : "";
      if (!confirm(`${names.length} öğrenci silinsin mi? ${preview}${more}. Bu öğrencilerin sınav sonuçları ve kişisel kayıtları da kaldırılır.`)) return;
      if (!deleteStudentsByIds(ids)) return;
      selectedStudentIds.clear();
      renderAll();
      toast(`${names.length} öğrenci silindi.`);
    }

    function deleteStudentsByIds(ids, options = {}) {
      const idSet = new Set((Array.isArray(ids) ? ids : []).filter(id => typeof id === "string"));
      const removedStudents = state.students.filter(student => idSet.has(student.id));
      if (!removedStudents.length) return false;
      const removedIds = new Set(removedStudents.map(student => student.id));
      const names = new Set(removedStudents.map(student => normalize(fullName(student))));
      const before = {
        students: state.students,
        attendanceRecords: state.attendanceRecords,
        exams: state.exams,
        birthdayReminderLog: state.birthdayReminderLog,
        birthdaySnoozeLog: state.birthdaySnoozeLog
      };
      state.students = state.students.filter((student) => !idSet.has(student.id));
      state.attendanceRecords = (state.attendanceRecords || []).map(record => {
        const previousMarks = Array.isArray(record.marks) ? record.marks : [];
        const marks = previousMarks.filter(mark => !removedIds.has(mark?.[0]));
        return marks.length === previousMarks.length ? record : { classId: record.classId, date: record.date, marks };
      }).filter(record => record.marks.length);
      state.exams = state.exams.map(exam => {
        const next = { ...exam };
        if (exam.results) {
          next.results = { ...exam.results };
          removedIds.forEach(id => delete next.results[id]);
        }
        if (exam.answerSheet?.answers) {
          next.answerSheet = { ...exam.answerSheet, answers: { ...exam.answerSheet.answers } };
          removedIds.forEach(id => delete next.answerSheet.answers[id]);
        }
        if (removedIds.has(exam.targetStudentId)) delete next.targetStudentId;
        if (exam.topicEvidence) {
          next.topicEvidence = { ...exam.topicEvidence };
          removedIds.forEach(id => delete next.topicEvidence[id]);
        }
        if (Array.isArray(exam.participants)) next.participants = exam.participants.filter(participant => !removedIds.has(participant.studentId));
        if (exam.importWarnings) {
          next.importWarnings = { ...exam.importWarnings };
          if (Array.isArray(exam.importWarnings.missingStudentIds)) {
            next.importWarnings.missingStudentIds = exam.importWarnings.missingStudentIds.filter(id => !removedIds.has(id));
          }
          if (Array.isArray(exam.importWarnings.noScoreNames)) {
            next.importWarnings.noScoreNames = exam.importWarnings.noScoreNames.filter(name => !names.has(normalize(name)));
          }
        }
        return next;
      });
      state.birthdayReminderLog = { ...(state.birthdayReminderLog || {}) };
      state.birthdaySnoozeLog = { ...(state.birthdaySnoozeLog || {}) };
      for (const log of [state.birthdayReminderLog, state.birthdaySnoozeLog]) {
        for (const key of Object.keys(log)) {
          if ([...removedIds].some(id => key.slice(5) === `${id}_today` || key.slice(5) === `${id}_before`)) delete log[key];
        }
      }
      if (options.save !== false && !saveState()) {
        state.students = before.students;
        state.attendanceRecords = before.attendanceRecords;
        state.exams = before.exams;
        state.birthdayReminderLog = before.birthdayReminderLog;
        state.birthdaySnoozeLog = before.birthdaySnoozeLog;
        return false;
      }
      return true;
    }

    function avatarHtml(student, options = {}) {
      const source = safeImageSource(student.photo);
      if (source) return `<img src="${escapeHtml(source)}" alt=""${options.lazy ? ' loading="lazy" decoding="async"' : ''} style="${studentPhotoStyle(student)}">`;
      return escapeHtml(initials(student));
    }

    function studentPhotoStyle(student) {
      const fit = ["cover", "contain", "fill", "none", "scale-down"].includes(student.photoFit) ? student.photoFit : "contain";
      const x = clampNumber(student.photoX, 0, 100, 50);
      const y = clampNumber(student.photoY, 0, 100, 50);
      return `object-fit:${fit};object-position:${x}% ${y}%;`;
    }

    function currentPhotoStyle() {
      return studentPhotoStyle({
        photoFit: els.studentPhotoFit.value || "contain",
        photoX: els.studentPhotoX.value || 50,
        photoY: els.studentPhotoY.value || 50
      });
    }

    function clampNumber(value, min, max, fallback) {
      const number = Number(value);
      if (!Number.isFinite(number)) return fallback;
      return Math.max(min, Math.min(max, number));
    }

    function initials(student) {
      const first = (student.firstName || "?").trim()[0] || "?";
      const last = (student.lastName || "").trim()[0] || "";
      return `${first}${last}`.toLocaleUpperCase("tr-TR");
    }

    function openStudentDialog(studentId = null) {
      ["student", "note", "meeting"].forEach(clearFormSave);
      studentEntryIds.notes = studentEntryIds.meetings = null;
      editingStudentId = studentId;
      const student = studentId ? state.students.find((item) => item.id === studentId) : blankStudent();
      if (!student) return;

      els.studentDialogTitle.textContent = studentId ? fullName(student) : "Yeni Öğrenci";
      els.studentNo.value = student.schoolNo || "";
      els.studentBirth.value = student.birthDate || "";
      els.studentFirstName.value = student.firstName || "";
      els.studentLastName.value = student.lastName || "";
      els.studentAddress.value = student.address || "";
      els.motherName.value = student.family?.motherName || "";
      els.motherJob.value = student.family?.motherJob || "";
      els.motherPhone.value = student.family?.motherPhone || "";
      els.fatherName.value = student.family?.fatherName || "";
      els.fatherJob.value = student.family?.fatherJob || "";
      els.fatherPhone.value = student.family?.fatherPhone || "";
      els.motherStatus.value = student.family?.motherStatus || "";
      els.fatherStatus.value = student.family?.fatherStatus || "";
      els.parentsMaritalStatus.value = student.family?.parentsMaritalStatus || "";
      els.custodyInfo.value = student.family?.custodyInfo || "";
      els.backupContactName.value = student.family?.backupContactName || "";
      els.backupContactPhone.value = student.family?.backupContactPhone || "";
      els.backupContactRelation.value = student.family?.backupContactRelation || "";
      els.siblingCount.value = student.family?.siblingCount || "";
      els.schoolTransport.value = student.family?.schoolTransport || "";
      els.homeOwnership.value = student.family?.homeOwnership || "";
      els.householdSize.value = student.family?.householdSize || "";
      els.studyRoomStatus.value = student.family?.studyRoomStatus || "";
      els.studentAchievements.value = student.family?.studentAchievements || "";
      els.specialPrograms.value = student.family?.specialPrograms || "";
      els.healthStatus.value = student.healthStatus || "";
      els.noteDate.value = today();
      els.noteText.value = "";
      els.meetingDate.value = today();
      els.meetingType.value = "Telefon";
      els.meetingText.value = "";
      renderPhoto(student);
      renderStudentNotes(student);
      renderStudentMeetings(student);
      renderStudentAcademic(student);
      activateTab("tabPersonal");
      els.deleteStudentBtn.style.visibility = studentId ? "visible" : "hidden";
      els.studentDialog.showModal();
    }

    function blankStudent() {
      return {
        id: uid("student"),
        classId: state.activeClassId,
        schoolNo: "",
        firstName: "",
        lastName: "",
        birthDate: "",
        address: "",
        photo: "",
        photoFit: "contain",
        photoX: 50,
        photoY: 50,
        family: {},
        healthStatus: "",
        notes: [],
        meetings: []
      };
    }

    function renderPhoto(student) {
      delete els.photoPreview.dataset.photo;
      els.studentPhotoFit.value = student.photoFit || "contain";
      els.studentPhotoX.value = clampNumber(student.photoX, 0, 100, 50);
      els.studentPhotoY.value = clampNumber(student.photoY, 0, 100, 50);
      els.photoPreview.innerHTML = student.photo ? `<img src="${escapeHtml(safeImageSource(student.photo))}" alt="" style="${studentPhotoStyle(student)}">` : "Foto";
      els.studentPhoto.value = "";
    }

    async function handlePhotoUpload(event) {
      const file = event.target.files?.[0];
      if (!file) return;
      studentPhotoProcessing = true;
      els.photoPreview.textContent = "Hazırlanıyor";
      try {
        const dataUrl = await readFileAsDataUrl(file);
        await openPhotoCropper(dataUrl);
      } catch (error) {
        console.error(error);
        toast("Fotoğraf hazırlanamadı. Lütfen farklı bir görsel deneyin.");
        studentPhotoProcessing = false;
        renderPhoto(editingStudentId ? state.students.find((item) => item.id === editingStudentId) || blankStudent() : blankStudent());
      } finally {
        els.studentPhoto.value = "";
      }
    }

    function readFileAsDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Fotoğraf okunamadı."));
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
    }

    function openPhotoCropper(dataUrl) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onerror = () => reject(new Error("Fotoğraf yüklenemedi."));
        image.onload = () => {
          cropState = {
            source: dataUrl,
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
            baseScale: 1,
            zoom: 1,
            x: 0,
            y: 0,
            drag: null
          };
          els.cropImage.src = dataUrl;
          els.cropImage.style.width = `${image.naturalWidth}px`;
          els.cropImage.style.height = `${image.naturalHeight}px`;
          els.cropZoom.value = "1";
          try {
            els.photoCropDialog.showModal();
          } catch (error) {
            els.photoCropDialog.show();
          }
          requestAnimationFrame(() => {
            initializeCropPosition();
            resolve();
          });
        };
        image.src = dataUrl;
      });
    }

    function initializeCropPosition() {
      if (!cropState) return;
      const frame = cropFrameSize();
      cropState.baseScale = Math.max(frame.width / cropState.naturalWidth, frame.height / cropState.naturalHeight);
      cropState.zoom = Number(els.cropZoom.value) || 1;
      centerCropImage();
    }

    function cropFrameSize() {
      const rect = els.cropFrame.getBoundingClientRect();
      return { width: rect.width || 280, height: rect.height || 280 };
    }

    function cropScale() {
      return (cropState?.baseScale || 1) * (cropState?.zoom || 1);
    }

    function centerCropImage() {
      if (!cropState) return;
      const frame = cropFrameSize();
      const scale = cropScale();
      cropState.x = (frame.width - cropState.naturalWidth * scale) / 2;
      cropState.y = (frame.height - cropState.naturalHeight * scale) / 2;
      constrainCropPosition();
      renderCropImage();
    }

    function updateCropZoom() {
      if (!cropState) return;
      const frame = cropFrameSize();
      const oldScale = cropScale();
      const centerX = (frame.width / 2 - cropState.x) / oldScale;
      const centerY = (frame.height / 2 - cropState.y) / oldScale;
      cropState.zoom = Number(els.cropZoom.value) || 1;
      const newScale = cropScale();
      cropState.x = frame.width / 2 - centerX * newScale;
      cropState.y = frame.height / 2 - centerY * newScale;
      constrainCropPosition();
      renderCropImage();
    }

    function startCropDrag(event) {
      if (!cropState) return;
      event.preventDefault();
      els.cropFrame.setPointerCapture?.(event.pointerId);
      cropState.drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: cropState.x,
        originY: cropState.y
      };
      window.addEventListener("pointermove", moveCropDrag);
      window.addEventListener("pointerup", endCropDrag, { once: true });
      window.addEventListener("pointercancel", endCropDrag, { once: true });
    }

    function moveCropDrag(event) {
      if (!cropState?.drag) return;
      cropState.x = cropState.drag.originX + event.clientX - cropState.drag.startX;
      cropState.y = cropState.drag.originY + event.clientY - cropState.drag.startY;
      constrainCropPosition();
      renderCropImage();
    }

    function endCropDrag() {
      if (cropState) cropState.drag = null;
      window.removeEventListener("pointermove", moveCropDrag);
    }

    function constrainCropPosition() {
      if (!cropState) return;
      const frame = cropFrameSize();
      const scale = cropScale();
      const width = cropState.naturalWidth * scale;
      const height = cropState.naturalHeight * scale;
      cropState.x = width <= frame.width ? (frame.width - width) / 2 : Math.min(0, Math.max(frame.width - width, cropState.x));
      cropState.y = height <= frame.height ? (frame.height - height) / 2 : Math.min(0, Math.max(frame.height - height, cropState.y));
    }

    function renderCropImage() {
      if (!cropState) return;
      els.cropImage.style.transform = `translate(${cropState.x}px, ${cropState.y}px) scale(${cropScale()})`;
    }

    function cancelPhotoCrop() {
      cropState = null;
      els.cropImage.removeAttribute("src");
      els.photoCropDialog.close();
      studentPhotoProcessing = false;
      renderPhoto(editingStudentId ? state.students.find((item) => item.id === editingStudentId) || blankStudent() : blankStudent());
    }

    function applyPhotoCrop() {
      if (!cropState) return;
      const frame = cropFrameSize();
      const outputSize = 520;
      const scale = cropScale();
      const sx = Math.max(0, -cropState.x / scale);
      const sy = Math.max(0, -cropState.y / scale);
      const sw = Math.min(cropState.naturalWidth - sx, frame.width / scale);
      const sh = Math.min(cropState.naturalHeight - sy, frame.height / scale);
      const canvas = document.createElement("canvas");
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outputSize, outputSize);
      ctx.drawImage(els.cropImage, sx, sy, sw, sh, 0, 0, outputSize, outputSize);
      const dataUrl = canvas.toDataURL("image/jpeg", .84);
      els.photoPreview.innerHTML = `<img src="${escapeHtml(safeImageSource(dataUrl))}" alt="" style="${currentPhotoStyle()}">`;
      els.photoPreview.dataset.photo = dataUrl;
      els.studentPhotoFit.value = "contain";
      els.studentPhotoX.value = 50;
      els.studentPhotoY.value = 50;
      cropState = null;
      els.cropImage.removeAttribute("src");
      els.photoCropDialog.close();
      studentPhotoProcessing = false;
      updatePhotoPreviewSettings();
      queueFormSave("student", saveStudentFromDialog);
    }

    function updatePhotoPreviewSettings() {
      const image = els.photoPreview.querySelector("img");
      if (!image) return;
      image.setAttribute("style", currentPhotoStyle());
    }

    function centerStudentPhoto() {
      els.studentPhotoX.value = 50;
      els.studentPhotoY.value = 50;
      updatePhotoPreviewSettings();
    }

    async function handleTeacherPhotoUpload(event) {
      const file = event.target.files?.[0];
      if (!file) return;
      teacherPhotoProcessing = true;
      els.teacherPhotoPreview.textContent = "Hazırlanıyor";
      try {
        const dataUrl = await compressImageFile(file, { maxSize: 520, quality: .78 });
        state.teacher = state.teacher || {};
        const previousPhoto = state.teacher.photo || "";
        state.teacher.photo = dataUrl;
        if (!saveState()) {
          state.teacher.photo = previousPhoto;
          renderTeacherPhoto();
          return;
        }
        renderTeacherPhoto();
        toast("Öğretmen fotoğrafı kaydedildi.");
      } catch (error) {
        console.error(error);
        toast("Öğretmen fotoğrafı hazırlanamadı.");
        renderTeacherPhoto();
      } finally {
        teacherPhotoProcessing = false;
      }
    }

    async function handleSchoolLogoUpload(event) {
      const file = event.target.files?.[0];
      if (!file) return;
      els.schoolLogoPreview.textContent = "Hazırlanıyor";
      try {
        const dataUrl = await compressImageFile(file, { maxSize: 360, quality: .82 });
        state.teacher = state.teacher || {};
        const previousLogo = state.teacher.schoolLogo || "";
        state.teacher.schoolLogo = dataUrl;
        if (!saveState()) {
          state.teacher.schoolLogo = previousLogo;
          renderSchoolLogo();
          return;
        }
        renderSchoolLogo();
        buildReport();
        toast("Okul logosu rapor antetine eklendi.");
      } catch (error) {
        console.error(error);
        toast("Okul logosu hazırlanamadı.");
        renderSchoolLogo();
      }
    }

    function closeStudentEditor() {
      if (!["student", "note", "meeting"].every(flushFormSave)) {
        if (!localSaveError) toast("Tamamlanmamış alanlar var. Öğrenci için en az ad veya soyad gerekli.");
        return;
      }
      els.studentDialog.close();
    }

    function saveStudentFromDialog() {
      if (studentPhotoProcessing) {
        return false;
      }
      if (!els.studentFirstName.value.trim() && !els.studentLastName.value.trim()) {
        return false;
      }
      const existing = state.students.find(item => item.id === editingStudentId);
      const student = { ...(existing || blankStudent()) };
      student.schoolNo = els.studentNo.value.trim();
      student.firstName = cleanName(els.studentFirstName.value);
      student.lastName = cleanName(els.studentLastName.value).toLocaleUpperCase("tr-TR");
      student.birthDate = els.studentBirth.value;
      student.address = els.studentAddress.value.trim();
      student.photoFit = els.studentPhotoFit.value || "contain";
      student.photoX = clampNumber(els.studentPhotoX.value, 0, 100, 50);
      student.photoY = clampNumber(els.studentPhotoY.value, 0, 100, 50);
      student.family = {
        motherName: els.motherName.value.trim(),
        motherJob: els.motherJob.value.trim(),
        motherPhone: els.motherPhone.value.trim(),
        fatherName: els.fatherName.value.trim(),
        fatherJob: els.fatherJob.value.trim(),
        fatherPhone: els.fatherPhone.value.trim(),
        motherStatus: els.motherStatus.value,
        fatherStatus: els.fatherStatus.value,
        parentsMaritalStatus: els.parentsMaritalStatus.value,
        custodyInfo: els.custodyInfo.value.trim(),
        backupContactName: els.backupContactName.value.trim(),
        backupContactPhone: els.backupContactPhone.value.trim(),
        backupContactRelation: els.backupContactRelation.value.trim(),
        siblingCount: els.siblingCount.value.trim(),
        schoolTransport: els.schoolTransport.value,
        homeOwnership: els.homeOwnership.value,
        householdSize: els.householdSize.value.trim(),
        studyRoomStatus: els.studyRoomStatus.value,
        studentAchievements: els.studentAchievements.value.trim(),
        specialPrograms: els.specialPrograms.value.trim()
      };
      student.healthStatus = els.healthStatus.value.trim();
      if (els.photoPreview.dataset.photo) {
        student.photo = els.photoPreview.dataset.photo;
      }
      if (existing && JSON.stringify(existing) === JSON.stringify(student)) return true;
      const before = state.students;
      state.students = existing ? before.map(item => item === existing ? student : item) : [...before, student];
      if (!saveState()) {
        state.students = before;
        return false;
      }
      editingStudentId = student.id;
      delete els.photoPreview.dataset.photo;
      els.studentDialogTitle.textContent = fullName(student);
      els.deleteStudentBtn.style.visibility = "visible";
      renderStudents();
      renderDashboard();
      renderReportSelectors();
      renderManualExamSelectors();
      return true;
    }

    function deleteStudentFromDialog() {
      if (!editingStudentId) return;
      const student = state.students.find((item) => item.id === editingStudentId);
      if (!student || !confirm(`${fullName(student)} silinsin mi? Bu öğrencinin kişisel bilgileri silinir, sınav geçmişi sınav kayıtlarından da kaldırılır.`)) return;
      ["student", "note", "meeting"].forEach(clearFormSave);
      if (!deleteStudentsByIds([editingStudentId])) return;
      selectedStudentIds.delete(editingStudentId);
      editingStudentId = null;
      els.studentDialog.close();
      renderAll();
      toast("Öğrenci silindi.");
    }

    function addNoteToStudent(options = {}) {
      return saveStudentEntry("notes", "note", els.noteText, { date: els.noteDate.value || today() }, options);
    }

    function addMeetingToStudent(options = {}) {
      return saveStudentEntry("meetings", "meeting", els.meetingText, { date: els.meetingDate.value || today(), type: els.meetingType.value }, options);
    }

    function saveStudentEntry(list, key, field, details, options) {
      const text = field.value.trim();
      if (!text) return true;
      if (!editingStudentId && !flushFormSave("student")) return false;
      const student = state.students.find(item => item.id === editingStudentId);
      if (!student) return false;
      const previous = student[list] || [];
      const existing = previous.find(item => item.id === studentEntryIds[list]);
      const entry = { id: existing?.id || uid(key), ...details, text };
      if (!existing || JSON.stringify(existing) !== JSON.stringify(entry)) {
        student[list] = existing ? previous.map(item => item === existing ? entry : item) : [entry, ...previous];
        if (!saveState()) { student[list] = previous; return false; }
      }
      studentEntryIds[list] = options.automatic ? entry.id : null;
      if (!options.automatic) {
        field.value = "";
        clearFormSave(key);
      }
      if (list === "notes") renderStudentNotes(student);
      else renderStudentMeetings(student);
      renderDashboard();
      renderReportSelectors();
      return true;
    }

    function renderStudentNotes(student) {
      const notes = student.notes || [];
      els.noteList.innerHTML = notes.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tarih</th><th>Öğretmen Notu</th><th>İşlem</th></tr></thead>
            <tbody>
              ${notes.map((note) => `
                <tr>
                  <td>${formatDate(note.date)}</td>
                  <td>${escapeHtml(note.text)}</td>
                  <td><button class="danger-btn" data-delete-note="${escapeHtml(note.id)}">Sil</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div class="empty">Henüz öğretmen notu yok.</div>`;
      els.noteList.querySelectorAll("[data-delete-note]").forEach((button) => {
        button.addEventListener("click", () => deleteNote(student.id, button.dataset.deleteNote));
      });
    }

    function renderStudentMeetings(student) {
      const meetings = student.meetings || [];
      els.meetingList.innerHTML = meetings.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tarih</th><th>Tür</th><th>Görüşme Notu</th><th>İşlem</th></tr></thead>
            <tbody>
              ${meetings.map((meeting) => `
                <tr>
                  <td>${formatDate(meeting.date)}</td>
                  <td>${escapeHtml(meeting.type)}</td>
                  <td>${escapeHtml(meeting.text)}</td>
                  <td><button class="danger-btn" data-delete-meeting="${escapeHtml(meeting.id)}">Sil</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div class="empty">Henüz veli görüşmesi yok.</div>`;
      els.meetingList.querySelectorAll("[data-delete-meeting]").forEach((button) => {
        button.addEventListener("click", () => deleteMeeting(student.id, button.dataset.deleteMeeting));
      });
    }

    function reportCurrentStudentMeetings() {
      if (!editingStudentId) return;
      els.studentDialog.close();
      showView("reportsView");
      els.reportType.value = "meetings";
      renderReportOptions();
      els.meetingReportStudent.value = editingStudentId;
      renderMeetingPicker();
      buildReport();
    }

    function reportCurrentStudentSummary() {
      if (!editingStudentId) return;
      els.studentDialog.close();
      showView("reportsView");
      els.reportType.value = "studentSummary";
      renderReportOptions();
      els.summaryStudent.value = editingStudentId;
      renderSummaryPickers();
      buildReport();
    }

    function renderStudentAcademic(student) {
      const rows = activeExams()
        .filter((exam) => exam.results?.[student.id])
        .map((exam) => {
          const total = exam.results[student.id].total;
          return `<tr><td>${escapeHtml(exam.name)}</td><td>${formatDate(exam.date)}</td><td>${escapeHtml(total.d)}</td><td>${escapeHtml(total.y)}</td><td>${escapeHtml(total.b)}</td><td>${formatPercent(total.percent)}</td></tr>`;
        }).join("");
      els.studentAcademic.innerHTML = rows
        ? `<div class="table-wrap"><table><thead><tr><th>Sınav</th><th>Tarih</th><th>D</th><th>Y</th><th>B</th><th>Başarı</th></tr></thead><tbody>${rows}</tbody></table></div>`
        : `<div class="empty">Bu öğrenciye ait akademik veri henüz yok.</div>`;
    }

    function activateTab(tabId) {
      document.querySelectorAll(".tab-btn").forEach((button) => button.classList.toggle("active", button.dataset.tab === tabId));
      document.querySelectorAll(".tab-panel").forEach((panel) => panel.classList.toggle("active", panel.id === tabId));
    }

    function saveSettingsAndClass(options = {}) {
      const before = JSON.parse(JSON.stringify(state));
      const teacherName = els.teacherName.value.trim() || "Kemal Öğretmen";
      state.teacher = state.teacher || {};
      state.teacher.name = teacherName;
      state.teacher.schoolName = els.schoolName.value.trim();
      const current = activeClass();
      const oldName = current?.name;
      const planner = readLessonPlannerBackup();
      const plannerClasses = Array.isArray(planner?.siniflar) ? planner.siniflar : [];
      const matches = plannerClasses.filter(item => current?.plannerId ? item.id === current.plannerId : normalize(item.name) === normalize(oldName));
      const uniqueRoster = state.classes.filter(item => normalize(item.name) === normalize(oldName)).length === 1;
      const linkedPlanner = matches.length === 1 && (current?.plannerId || uniqueRoster) ? matches[0] : null;
      if (current) {
        current.name = cleanClassName(els.className.value) || current.name || "Sınıfım";
        current.teacherName = teacherName;
        current.year = els.classYear.value.trim() || current.year || "";
        if (linkedPlanner) current.plannerId = linkedPlanner.id;
      }
      if (JSON.stringify(state) === JSON.stringify(before)) return true;
      if (!saveState()) { state = before; return false; }
      if (linkedPlanner && current.name !== oldName) {
        linkedPlanner.name = current.name;
        restoreLessonPlannerBackup(planner);
      }
      if (!options.automatic) clearFormSave("settings");
      renderClassSelect();
      renderClassManager();
      renderDashboard();
      renderReportSelectors();
      renderManualExamSelectors();
      return true;
    }

    function finishClassEditing() {
      if (!flushFormSave("settings") || !flushFormSave("calendar") || !canDiscardManualExam()) return false;
      if (calendarDraftId) clearCalendarForm();
      return true;
    }

    function addClassFromPanel() {
      if (!finishClassEditing()) return;
      const teacherName = els.teacherName.value.trim() || state.teacher?.name || "Kemal Öğretmen";
      const newClassName = cleanClassName(els.newClassName.value);
      if (!newClassName) {
        toast("Yeni sınıf adını yazın.");
        els.newClassName.focus();
        return;
      }
      const year = els.classYear.value.trim() || "2025-2026";
      const sameClass = state.classes.find((item) => normalize(item.name) === normalize(newClassName) && normalize(item.year || "") === normalize(year));
      if (sameClass && !confirm(`${classLabel(sameClass)} zaten var. Yine de aynı adla yeni sınıf eklensin mi?`)) return;
      const before = JSON.parse(JSON.stringify(state));
      state.teacher = state.teacher || {};
      state.teacher.name = teacherName;
      state.teacher.schoolName = els.schoolName.value.trim();
      const classId = uid("class");
      state.classes.push({
        id: classId,
        name: newClassName,
        year,
        teacherName
      });
      state.activeClassId = classId;
      if (!saveState()) { state = before; return; }
      selectedStudentIds.clear();
      els.newClassName.value = "";
      renderAll();
      toast(`${newClassName} sınıfı eklendi.`);
    }

    function deleteActiveClass() {
      const current = activeClass();
      if (!current || state.classes.length <= 1) {
        toast("En az bir sınıf kalmalı.");
        return;
      }
      if (!confirm(`${current.name} sınıfı ve bu sınıfa ait öğrenciler/sınavlar silinsin mi?`)) return;
      if (!finishClassEditing()) return;
      const before = JSON.parse(JSON.stringify(state));
      deleteStudentsByIds(state.students.filter(student => student.classId === current.id).map(student => student.id), { save: false });
      state.classes = state.classes.filter((item) => item.id !== current.id);
      state.students = state.students.filter((student) => student.classId !== current.id);
      state.exams = state.exams.filter((exam) => exam.classId !== current.id);
      state.scheduleItems = (state.scheduleItems || []).filter((item) => item.classId !== current.id);
      state.weeklyPlans = (state.weeklyPlans || []).filter((item) => item.classId !== current.id);
      state.calendarEvents = (state.calendarEvents || []).filter((item) => item.classId !== current.id);
      state.teacherTasks = (state.teacherTasks || []).filter((item) => item.classId !== current.id);
      state.attendanceRecords = (state.attendanceRecords || []).filter((item) => item.classId !== current.id);
      state.activeClassId = state.classes[0].id;
      if (!saveState()) { state = before; return; }
      selectedStudentIds.clear();
      renderAll();
      toast("Sınıf silindi.");
    }

    async function importExamFromExcel(options = {}) {
      const version = ++examImportVersion;
      pendingImport = null;
      const file = els.excelFile.files?.[0];
      const classId = state.activeClassId;
      const selectedExam = state.exams.find((exam) => exam.classId === classId && exam.id === els.updateExamSelect.value);
      const examName = els.examName.value.trim() || selectedExam?.name || "";
      if (!file) {
        toast("Önce Excel dosyasını seçin.");
        return;
      }
      if (!examName) {
        toast("Deneme sınavı adını yazın.");
        return;
      }
      if (!window.XLSX) {
        toast("Excel okuma kütüphanesi yüklenemedi. İnternet bağlantısını kontrol edin.");
        return;
      }

      try {
        const parsed = options.parsed || await parseExcelFile(file, version, {editable:true});
        if (options.parsed && examColumnDraft?.file === file) examColumnDraft.version = version;
        if (version !== examImportVersion || classId !== state.activeClassId) return;
        if (!parsed.students.length) throw new Error("Öğrenci satırı bulunamadı.");

        const category = els.examImportCategory.value || 'general';
        const existing = selectedExam || activeExams().find(exam => exam.name === examName && examCategory(exam) === category);
        if (existing && (existing.answerSheet || examCategory(existing) === 'individual')) throw new Error('Bu sınavı kayıtlı sınavlardan Düzenle ile güncelleyin.');
        const maxScore = toNumberOrNull(els.examMaxScore.value);
        if (!isFiniteNumber(maxScore) || maxScore <= 0) throw new Error('Toplam puan sıfırdan büyük bir sayı olmalı.');
        const scoring = scoringOptionsFromInputs(parsed.subjects, els.examSubjectPoints.value, els.examWrongPenalty.checked, maxScore);
        if (selectedExam && normalizeScoringOptions(selectedExam.scoring).penaltyDivisor === 4 && els.examWrongPenalty.checked) {
          scoring.penaltyDivisor = 4;
        }
        if (els.examSubjectPoints.value.trim() && Object.keys(scoring.subjectPoints).length !== parsed.subjects.length) throw new Error('Ders puanları yazıyorsanız her derse puan girin. Yalnız toplam puanı belirtmek için Toplam puan alanını kullanıp ders puanlarını boş bırakın.');
        if (existing && !confirm("Bu isimde bir sınav zaten var. Tamam derseniz mevcut sınav güncellenir ve yeni Excel verileri aynı sınava işlenir.")) return;

        pendingImport = buildImportPlan(parsed, {
          name: examName,
          type: (!selectedExam && existing?.type) || cleanName(els.examImportType?.value) || "Deneme",
          category,
          date: els.examDate.value || today(),
          sourceFile: file.name,
          scope: els.examScope.value,
          showRankings: els.showRankings.checked,
          scoring,
          classId,
          rosterSignature: studentRosterSignature(classId),
          sheetName: parsed.sheetName,
          formatNote: parsed.formatNote,
          existingExamId: existing?.id || null,
          allowReview: true
        });
        renderImportReview(pendingImport);
        els.importReviewDialog.showModal();
      } catch (error) {
        if (version !== examImportVersion) return;
        console.error(error);
        els.importSummary.innerHTML = `<div class="empty">Excel okunamadı: ${escapeHtml(error.message || String(error))}</div>`;
        if (/başlık|sütun|hücre|sonuç sayfası/i.test(error.message)) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'ghost-btn';
          button.textContent = 'Sütunları elle eşleştir';
          button.addEventListener('click', openExamColumnMapping);
          els.importSummary.appendChild(button);
        }
      }
    }

    function validImportSubjects(subjects) {
      const values=Object.values(subjects || {});
      return values.length>0 && values.every(item=>item && ['d','y','b'].every(key=>Number.isSafeInteger(item[key])&&item[key]>=0) && Number.isSafeInteger(item.d+item.y+item.b)) && values.some(item=>item.d+item.y+item.b>0);
    }

    function examSourceHtml(student) {
      const issues = Object.values(student.sourceIssues || {});
      if (!student.sourceRow) return '';
      return `<details class="import-source"><summary>Excel satırı ${student.sourceRow}</summary>
        <strong>${escapeHtml(student.sourceIdentity || "")}</strong>
        ${Object.entries(student.sourceCells || {}).map(([subject, value]) => `<p>${escapeHtml(subject)}<br><code>${escapeHtml(value)}</code></p>`).join("")}
        ${issues.map(issue => `<p>${escapeHtml(issue.message)}<br><code>${escapeHtml(issue.raw || "Boş hücre")}</code></p>`).join("")}
      </details>`;
    }

    function examSourceReviewHtml(row) {
      const student = row.rowStudent;
      const source = examSourceHtml(student);
      const needsConfirmation = Object.values(student.sourceIssues || {}).some(issue => issue.verify);
      return source + (needsConfirmation ? `<label class="import-verified"><input type="checkbox" data-import-field="verified" ${student.verifiedSource ? "checked" : ""}> Kaynakla karşılaştırdım</label>` : '');
    }

    function importEditorHtml(plan) {
      const page = plan.reviewPage || 0, pageSize = 25;
      const pageCount = Math.max(1, Math.ceil(plan.rows.length / pageSize));
      const rows = plan.rows.slice(page * pageSize, (page + 1) * pageSize);
      const errors = plan.rows.filter(row => !row.excluded && row.errors.length).length;
      return `<div class="import-review-toolbar">
        <strong data-import-review-status role="status">${errors ? `${errors} satır düzeltme bekliyor` : "Öğretmen onayı bekleniyor"}</strong>
        <button type="button" class="ghost-btn" data-recheck-import>Düzeltmeleri Kontrol Et</button>
        ${pageCount > 1 ? `<span>${page + 1} / ${pageCount}</span><button type="button" class="ghost-btn" data-import-page="${page - 1}" aria-label="Önceki satırlar" ${page === 0 ? "disabled" : ""}>‹</button>
        <button type="button" class="ghost-btn" data-import-page="${page + 1}" aria-label="Sonraki satırlar" ${page + 1 >= pageCount ? "disabled" : ""}>›</button>` : ""}</div>
        <div class="import-edit-grid" tabindex="0" aria-label="Düzenlenebilir sınav sonuçları"><table class="exam-import-results">
          <thead><tr><th>Al</th><th>Okul no</th><th>Ad</th><th>Soyad</th>${plan.subjects.map(subject => `<th>${escapeHtml(subject)}<br>D / Y / B</th>`).join("")}</tr></thead>
          <tbody>${rows.map(importEditorRowHtml.bind(null, plan.subjects)).join("")}</tbody></table></div>`;
    }

    function importEditorRowHtml(subjects, row) {
      const student = row.rowStudent;
      const name = fullName(student);
      const status = row.excluded ? "Atlandı" : row.errors.join(" · ") || (row.matchName ? `Eşleşti: ${row.matchName}` : row.outsideClass ? "Farklı şube" : "Sınıf listesinde yok");
      return `<tr class="${row.excluded ? "import-row-excluded" : row.errors.length ? "import-row-error" : ""}" data-edit-import-row="${row.index}">
        <td><input type="checkbox" data-import-field="include" aria-label="${escapeHtml(name)} satırını al" ${row.excluded ? "" : "checked"}></td>
        ${Object.entries({schoolNo:"Okul no",firstName:"Ad",lastName:"Soyad"}).map(([key, label]) => `<td>
          <input class="identity-input" data-import-field="${key}" aria-label="${escapeHtml(name + " " + label)}" value="${escapeHtml(student[key] || "")}">
          ${key === "firstName" ? `<small class="import-row-status">${escapeHtml(status)}</small>${examSourceReviewHtml(row)}` : ""}</td>`).join("")}
        ${subjects.map(subject => `<td><div class="import-counts">${["d","y","b"].map(key => `<input data-import-field="${key}" data-import-subject="${escapeHtml(subject)}" inputmode="numeric" aria-label="${escapeHtml(name + " " + subject + " " + key.toUpperCase())}" value="${escapeHtml(student.subjects?.[subject]?.[key] ?? "")}">`).join("")}</div></td>`).join("")}
      </tr>`;
    }

    function recheckExamImport(page) {
      if (!pendingImport) return;
      const allowNew=els.allowNewStudents.checked;
      const raw=pendingImport.rows.map(row=>JSON.parse(JSON.stringify(row.rowStudent)));
      els.importReviewBody.querySelectorAll('[data-edit-import-row]').forEach(tr=>{
        const row=raw[Number(tr.dataset.editImportRow)];if(!row)return;
        row.excluded=!tr.querySelector('[data-import-field="include"]').checked;
        const verified = tr.querySelector('[data-import-field="verified"]');
        if (verified) row.verifiedSource = verified.checked;
        for(const key of ['schoolNo','firstName','lastName']) row[key]=tr.querySelector(`[data-import-field="${key}"]`).value.trim();
        for(const subject of pendingImport.subjects) {
          const inputs=Array.from(tr.querySelectorAll('[data-import-subject]')).filter(input=>input.dataset.importSubject===subject);
          const values=inputs.map(input=>input.value.trim());
          if(values.every(value=>value==='')) delete row.subjects[subject];
          else row.subjects[subject]=Object.fromEntries(inputs.map(input=>[input.dataset.importField,examCountValue(input.value) ?? input.value.trim()]));
        }
        row.hasScores=Object.keys(row.subjects).length>0;
      });
      const next=buildImportPlan({subjects:pendingImport.subjects,students:raw},pendingImport.meta);
      next.edited = pendingImport.edited;
      next.reviewPage=Number.isInteger(page)?page:(pendingImport.reviewPage || 0);
      pendingImport=next;
      renderImportReview(next);
      els.allowNewStudents.checked=allowNew;
    }

    function buildImportPlan(parsed, meta) {
      const currentStudents = activeStudents();
      const classSection = examClassSection(activeClass()?.name);
      const matchedExistingIds = new Set();
      const participants = [];
      const identities = new Set();
      const rows = parsed.students.map((rowStudent, index) => {
        let match = null;
        const errors = [];
        const sourceSection = examClassSection(rowStudent.className);
        const outsideClass = Boolean(meta.scope && meta.scope !== "class" && classSection && sourceSection && classSection !== sourceSection);
        if (!rowStudent.excluded) {
          if (!outsideClass) {
            try {match = findStudentMatch(rowStudent, currentStudents);} catch(error) {if(!meta.allowReview) throw error;errors.push(error.message);}
          }
          if (rowStudent.hasScores && !validImportSubjects(rowStudent.subjects)) errors.push('D/Y/B alanları sıfır veya pozitif tam sayı olmalı.');
          if (![rowStudent.firstName, rowStudent.lastName].some(value => /\p{L}/u.test(value || ''))) errors.push('Öğrenci adı gerekli.');
          for (const [subject, count] of Object.entries(rowStudent.questionCounts || {})) {
            const item = rowStudent.subjects[subject];
            if (item && [item.d, item.y, item.b].every(Number.isSafeInteger) && item.d + item.y + item.b !== count) errors.push(subject + ': D/Y/B toplamı ' + count + ' olmalı.');
          }
          for (const [subject, issue] of Object.entries(rowStudent.sourceIssues || {})) {
            const item = rowStudent.subjects[subject];
            if (issue.verify ? !rowStudent.verifiedSource && !examAggregateMatches(issue.total, rowStudent.subjects) :
              !item || !['d','y','b'].every(key => Number.isSafeInteger(item[key]) && item[key] >= 0)) errors.push(issue.message);
          }
        }
        const key = match?.id || JSON.stringify([
          meta.scope === "class" ? "" : normalize(rowStudent.schoolName),
          meta.scope === "class" ? "" : normalize(rowStudent.className),
          rowStudent.schoolNo ? 'no:' + rosterNumber(rowStudent.schoolNo) : 'name:' + normalize(fullName(rowStudent))
        ]);
        if (!rowStudent.excluded && identities.has(key)) {const message=`${fullName(rowStudent)} için birden fazla satır bulundu. Tekrar eden satırı atlayın.`;if(!meta.allowReview)throw new Error(message);errors.push(message);}
        if (!rowStudent.excluded) identities.add(key);
        if (match && !rowStudent.excluded) matchedExistingIds.add(match.id);
        if (rowStudent.hasScores && !rowStudent.excluded && !errors.length) {
          participants.push(makeParticipantFromRow(rowStudent, index, match?.id || null, meta.scoring));
        }
        return {
          index,
          errors,
          outsideClass,
          excluded: !!rowStudent.excluded,
          rowStudent,
          matchId: match?.id || null,
          matchName: match ? fullName(match) : "",
          matchType: match ? (rowStudent.schoolNo && String(match.schoolNo || "") === String(rowStudent.schoolNo) ? "Okul no" : "Ad soyad") : "Yeni",
          hasScores: rowStudent.hasScores
        };
      });
      const newRows = rows.filter((row) => !row.excluded && !row.matchId);
      const matchedRows = rows.filter((row) => !row.excluded && row.matchId);
      const noScoreRows = rows.filter((row) => !row.excluded && !row.hasScores);
      const missingStudents = currentStudents.filter((student) => !matchedExistingIds.has(student.id));
      return {
        meta,
        subjects: parsed.subjects,
        participants,
        rows,
        matchedRows,
        newRows,
        noScoreRows,
        missingStudents
      };
    }

    function examClassSection(value) {
      const match = normalize(value).match(/^(\d{1,2})\s*([A-Z])(?: SINIF(?:I)?)?$/);
      return match ? match[1] + match[2] : "";
    }

    function findStudentMatch(rowStudent, students) {
      if (rowStudent.schoolNo) {
        const matches = students.filter(student => rosterNumber(student.schoolNo) === rosterNumber(rowStudent.schoolNo));
        if (matches.length > 1) throw new Error(`${rowStudent.schoolNo} okul numarası sınıfta birden fazla öğrencide var. Önce öğrenci listesini düzeltin.`);
        const byNo = matches[0];
        if (byNo) {
          if (normalize(fullName(byNo)) !== normalize(fullName(rowStudent))) throw new Error(`${rowStudent.schoolNo} okul numarası ${fullName(byNo)} adına kayıtlı; dosyada ${fullName(rowStudent)} yazıyor. Eşleşmeyi düzeltin.`);
          return byNo;
        }
      }
      const keyName = normalize(`${rowStudent.firstName} ${rowStudent.lastName}`);
      const matches = students.filter(student => normalize(fullName(student)) === keyName);
      if (matches.length > 1) throw new Error(`${fullName(rowStudent)} adı birden fazla öğrencide var. Dosyaya okul numarası ekleyin.`);
      if (matches[0]?.schoolNo && rowStudent.schoolNo && rosterNumber(matches[0].schoolNo) !== rosterNumber(rowStudent.schoolNo)) throw new Error(`${fullName(rowStudent)} için okul numarası farklı. Öğrenci listesini veya dosyayı düzeltin.`);
      return matches[0] || null;
    }

    function renderImportReview(plan) {
      const scored = plan.participants.length;
      const sourceSections = [...new Set(plan.rows.map(row => examClassSection(row.rowStudent.className)).filter(Boolean))];
      const targetSection = examClassSection(activeClass()?.name);
      const differentSection = targetSection && sourceSections.length && !sourceSections.includes(targetSection);
      const reviewList = (items, emptyText, mapper) => (
        items.length
          ? `<ul>${items.slice(0, 30).map((item) => `<li>${mapper(item)}</li>`).join("")}${items.length > 30 ? `<li>... ${items.length - 30} kayıt daha</li>` : ""}</ul>`
          : `<p>${escapeHtml(emptyText)}</p>`
      );
      els.importReviewBody.innerHTML = `
        <div class="note-item">
          <strong>${escapeHtml(plan.meta.name)}</strong>
          <p>${formatDate(plan.meta.date)} · ${escapeHtml(plan.meta.sourceFile)} · ${plan.subjects.map(escapeHtml).join(", ")}${plan.meta.existingExamId ? " · mevcut sınav güncellenecek" : ""}</p>
          <p>${escapeHtml(plan.meta.sheetName || '')} · ${escapeHtml(plan.meta.formatNote || 'D/Y/B sütunları okundu.')} Sınıf: ${escapeHtml(classLabel(activeClass()))}</p>
          ${sourceSections.length ? `<p>Excel'deki şubeler: ${escapeHtml(sourceSections.map(section => section.slice(0, -1) + '/' + section.at(-1)).join(', '))}.${differentSection ? ' Seçili sınıf dosyada görünmüyor; kaydetmeden önce şubeyi kontrol edin.' : ''}</p>` : ''}
          <p>Yayınevinin puanı ve sıralaması aktarılmaz. Puan ve sıralama burada seçtiğiniz puanlama ve katılımcılara göre hesaplanır.</p>
          <div class="badges">
            <span class="badge green">${plan.matchedRows.length} eşleşen</span>
            <span class="badge blue">${plan.newRows.length} yeni</span>
            <span class="badge red">${plan.missingStudents.length} Excel'de yok</span>
            <span class="badge gold">${scored} sonuçlu kayıt</span>
            <span class="badge blue">${scopeLabel(plan.meta.scope)} kıyas havuzu: ${plan.participants.length}</span>
            ${plan.meta.scoring?.penaltyDivisor ? `<span class="badge red">${plan.meta.scoring.penaltyDivisor} yanlış 1 doğru</span>` : ""}
            ${plan.meta.scoring?.pointTotal ? `<span class="badge gold">Puanlı: ${formatNumber(plan.meta.scoring.pointTotal)} puan</span>` : `<span class="badge gold">${formatNumber(plan.meta.scoring?.maxScore || 100)} puan üzerinden değerlendirme</span>`}
          </div>
        </div>
        ${importQualityNotes(plan)}
        ${importEditorHtml(plan)}
        <details><summary>Okunan sonuçlar — D: doğru, Y: yanlış, B: boş</summary>
        <div style="overflow:auto;max-height:360px" tabindex="0" aria-label="Okunan sınav sonuçları">
          <table class="exam-import-results"><thead><tr><th>Okul no</th><th>Öğrenci</th>${plan.subjects.map(subject => `<th>${escapeHtml(subject)}<br>D / Y / B</th>`).join('')}</tr></thead>
          <tbody>${plan.rows.slice(0,200).map(row => `<tr><td data-label="Okul no">${escapeHtml(row.rowStudent.schoolNo || '—')}</td><td data-label="Öğrenci">${escapeHtml(fullName(row.rowStudent))}</td>${plan.subjects.map(subject => { const s = row.rowStudent.subjects[subject]; return `<td data-label="${escapeHtml(subject)} (D/Y/B)">${s ? `${escapeHtml(s.d)} / ${escapeHtml(s.y)} / ${escapeHtml(s.b)}` : 'Sonuç yok'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>
        </div>
        </details>
        <div class="review-grid" style="margin-top:12px">
          <div class="review-box">
            <h4>Eşleşen öğrenciler</h4>
            ${reviewList(plan.matchedRows, "Henüz eşleşen öğrenci yok.", (row) => `${escapeHtml(row.rowStudent.schoolNo || "-")} · ${escapeHtml(row.rowStudent.firstName)} ${escapeHtml(row.rowStudent.lastName)} → ${escapeHtml(row.matchName)} (${escapeHtml(row.matchType)})`)}
          </div>
          <div class="review-box">
            <h4>Sınıfla eşleşmeyen satırlar</h4>
            ${reviewList(plan.newRows, "Yeni öğrenci bulunmadı.", (row) => `${escapeHtml(row.rowStudent.schoolNo || "-")} · ${escapeHtml(row.rowStudent.firstName)} ${escapeHtml(row.rowStudent.lastName)}`)}
          </div>
          <div class="review-box">
            <h4>Sınıfta var, Excel'de yok</h4>
            ${reviewList(plan.missingStudents, "Sınıftaki tüm öğrenciler Excel dosyasında görünüyor.", (student) => `${escapeHtml(student.schoolNo || "-")} · ${escapeHtml(fullName(student))}`)}
          </div>
          <div class="review-box">
            <h4>Excel'de var ama sonucu boş</h4>
            ${reviewList(plan.noScoreRows, "Sonucu boş görünen öğrenci yok.", (row) => `${escapeHtml(row.rowStudent.schoolNo || "-")} · ${escapeHtml(row.rowStudent.firstName)} ${escapeHtml(row.rowStudent.lastName)}`)}
          </div>
        </div>
        <p style="margin-bottom:0;color:var(--muted)">Eşleşmeyen satırlar yeni öğrenci olarak ancak kutuyu işaretlerseniz eklenir.${plan.meta.scope === "class" ? "" : " Diğer geçerli satırlar yalnızca sınavın kıyaslama havuzuna alınır."}</p>
      `;
      els.allowNewStudents.checked = false;
      els.confirmImportReviewBtn.disabled = plan.rows.some(row=>!row.excluded&&row.errors.length>0) || !plan.rows.some(row=>!row.excluded&&row.hasScores);
      els.importReviewBody.querySelectorAll('[data-import-field]').forEach(input=>input.addEventListener('input',()=>{
        pendingImport.dirty = true; pendingImport.edited = true; els.confirmImportReviewBtn.disabled = true;
        if (input.dataset.importSubject) {
          const verified = input.closest('tr')?.querySelector('[data-import-field="verified"]');
          if (verified) verified.checked = false;
        }
        const status=els.importReviewBody.querySelector('[data-import-review-status]');if(status)status.textContent='Düzenlemeler kontrol bekliyor.';
      }));
      els.importReviewBody.querySelector('[data-recheck-import]')?.addEventListener('click',recheckExamImport);
      els.importReviewBody.querySelectorAll('[data-import-page]').forEach(button=>button.addEventListener('click',()=>recheckExamImport(Number(button.dataset.importPage))));
    }

    function commitPendingImport() {
      if (!pendingImport) return;
      if (pendingImport.dirty || pendingImport.rows.some(row=>!row.excluded&&row.errors?.length)) {toast('Önce düzeltmeleri kontrol edin.');return;}
      if (!pendingImport.rows.some(row=>!row.excluded&&row.hasScores)) {toast('Yüklenecek geçerli sınav sonucu yok.');return;}
      if (pendingImport.meta.classId && pendingImport.meta.classId !== state.activeClassId) { pendingImport = null; els.importReviewDialog.close(); toast('Sınıf değişti. Dosyayı yeniden kontrol edin.'); return; }
      if (pendingImport.meta.rosterSignature && pendingImport.meta.rosterSignature !== studentRosterSignature(state.activeClassId)) { pendingImport = null; els.importReviewDialog.close(); toast('Öğrenci listesi değişti. Dosyayı yeniden kontrol edin.'); return; }
      const before = JSON.parse(JSON.stringify(state));
      const allowNew = els.allowNewStudents.checked;
      const results = {};
      const linkedRows = new Map();
      let created = 0;
      let matched = 0;
      let skippedNew = 0;
      let scored = 0;
      const wasUpdate = !!pendingImport.meta.existingExamId;

      pendingImport.rows.forEach((row) => {
        if (row.excluded) return;
        let student = row.matchId ? state.students.find((item) => item.id === row.matchId) : null;
        if (student) {
          matched += 1;
          if (!student.schoolNo && row.rowStudent.schoolNo) student.schoolNo = row.rowStudent.schoolNo;
        } else if (allowNew && !row.outsideClass) {
          student = createStudentFromRow(row.rowStudent);
          linkedRows.set(row.index, student.id);
          created += 1;
        } else {
          skippedNew += 1;
        }
        if (student && row.rowStudent.hasScores) {
          results[student.id] = makeResult(row.rowStudent.subjects, pendingImport.meta.scoring);
          scored += 1;
        }
      });

      if (pendingImport.meta.scope === "class" && !scored) {
        state = before;
        toast('Bu sınıfta kaydedilecek eşleşmiş sonuç yok. Eşleşmeyi düzeltin veya yeni öğrencileri eklemeyi seçin.');
        return;
      }

      const examPayload = {
        id: pendingImport.meta.existingExamId || uid("exam"),
        classId: state.activeClassId,
        name: pendingImport.meta.name,
        type: pendingImport.meta.type,
        category: pendingImport.meta.category,
        date: pendingImport.meta.date,
        sourceFile: pendingImport.meta.sourceFile,
        scope: pendingImport.meta.scope,
        showRankings: pendingImport.meta.showRankings,
        scoring: pendingImport.meta.scoring,
        subjects: pendingImport.subjects,
        results,
        participants: pendingImport.participants.map(item => linkedRows.has(item.rowIndex) ? { ...item, studentId: linkedRows.get(item.rowIndex) } : item)
          .filter(item => pendingImport.meta.scope !== "class" || item.studentId),
        importWarnings: {
          missingStudentIds: pendingImport.missingStudents.map((student) => student.id),
          noScoreNames: pendingImport.noScoreRows.map((row) => fullName(row.rowStudent)),
          skippedNew
        },
        importedAt: new Date().toISOString()
      };
      if (pendingImport.meta.existingExamId) mergeExamPayload(examPayload);
      else state.exams.push(examPayload);
      if (!saveState()) { state = before; return; }
      els.importSummary.innerHTML = `<div class="note-item"><strong>${escapeHtml(pendingImport.meta.name)}</strong><p>${matched} eşleşen, ${created} yeni öğrenci, ${skippedNew} atlanan yeni öğrenci, ${scored} sınav sonucu ${pendingImport.meta.existingExamId ? "güncellendi" : "eklendi"}. Excel'de görünmeyen sınıf öğrencisi: ${pendingImport.missingStudents.length}.</p></div>`;
      els.excelFile.value = "";
      els.examName.value = "";
      if (els.examImportType) els.examImportType.value = "Deneme";
      els.examImportCategory.value = "general";
      els.updateExamSelect.value = "";
      pendingImport = null;
      els.importReviewDialog.close();
      renderAll();
      toast(wasUpdate ? "Onaylandı ve sınav güncellendi." : "Onaylandı ve sınav sisteme eklendi.");
    }

    function mergeExamPayload(payload) {
      const exam = state.exams.find((item) => item.id === payload.id);
      if (!exam) {
        state.exams.push(payload);
        return;
      }
      exam.date = payload.date || exam.date;
      exam.type = payload.type || exam.type;
      exam.category = payload.category || exam.category;
      exam.scope = payload.scope || exam.scope || "class";
      exam.showRankings = payload.showRankings;
      exam.scoring = normalizeScoringOptions(payload.scoring || exam.scoring);
      exam.sourceFile = Array.from(new Set([...(exam.sourceFile || '').split(' + '), payload.sourceFile].filter(Boolean))).join(' + ');
      exam.subjects = Array.from(new Map([...(exam.subjects || []), ...(payload.subjects || [])].map(canonical => {
        const subject = canonicalExamSubject(canonical);
        return [normalize(subject), subject];
      })).values());
      exam.results = mergeExamResults(exam.results || {}, payload.results || {}, exam.scoring);
      exam.participants = mergeParticipants(exam.participants || [], payload.participants || [], exam.scoring);
      exam.importWarnings = {
        missingStudentIds: Array.from(new Set([...(exam.importWarnings?.missingStudentIds || []), ...(payload.importWarnings?.missingStudentIds || [])])),
        noScoreNames: Array.from(new Set([...(exam.importWarnings?.noScoreNames || []), ...(payload.importWarnings?.noScoreNames || [])])),
        skippedNew: (exam.importWarnings?.skippedNew || 0) + (payload.importWarnings?.skippedNew || 0)
      };
      exam.updatedAt = new Date().toISOString();
    }

    function mergeExamResults(existing, incoming, scoring = {}) {
      const merged = { ...existing };
      Object.entries(incoming).forEach(([studentId, result]) => {
        if (!merged[studentId]) {
          merged[studentId] = makeResult(result.subjects || {}, scoring);
          return;
        }
        merged[studentId] = makeResult(mergeImportedSubjects(merged[studentId].subjects, result.subjects), scoring);
      });
      Object.entries(merged).forEach(([studentId, result]) => {
        merged[studentId] = makeResult(mergeImportedSubjects({}, result.subjects), scoring);
      });
      return merged;
    }

    function mergeImportedSubjects(existing = {}, incoming = {}) {
      const subjects = new Map();
      for (const [name, score] of [...Object.entries(existing), ...Object.entries(incoming)]) {
        const subject = canonicalExamSubject(name);
        subjects.set(normalize(subject), [subject, score]);
      }
      return Object.fromEntries(subjects.values());
    }

    function mergeParticipants(existing, incoming, scoring = {}) {
      const map = new Map();
      existing.forEach((item) => map.set(participantKey(item), item));
      incoming.forEach((item) => {
        const key = participantKey(item);
        const current = map.get(key);
        if (!current) {
          map.set(key, item);
          return;
        }
        map.set(key, {
          ...current,
          ...item,
          result: makeResult(mergeImportedSubjects(current.result?.subjects, item.result?.subjects), scoring)
        });
      });
      return Array.from(map.values()).map((item) => ({
        ...item,
        result: makeResult(mergeImportedSubjects({}, item.result?.subjects), scoring)
      }));
    }

    function participantKey(item) {
      return item.studentId || JSON.stringify([
        normalize(item.provinceName), normalize(item.schoolName), examClassSection(item.className) || normalize(item.className),
        rosterNumber(item.schoolNo), normalize(item.name || fullName(item))
      ]);
    }

    function createStudentFromRow(rowStudent) {
      const student = blankStudent();
      updateStudentBasicsFromRow(student, rowStudent);
      state.students.push(student);
      return student;
    }

    function updateStudentBasicsFromRow(student, rowStudent) {
      student.classId = state.activeClassId;
      student.schoolNo = rowStudent.schoolNo || student.schoolNo || "";
      student.firstName = rowStudent.firstName || student.firstName || "";
      student.lastName = rowStudent.lastName || student.lastName || "";
      student.family = student.family || {};
      student.notes = student.notes || [];
      student.meetings = student.meetings || [];
    }

    function clearStudentRosterImport(dropWorkbook = false) {
      studentImportVersion += 1;
      pendingStudentImport = null;
      els.studentImportSummary.textContent = '';
      els.studentImportPreview.replaceChildren();
      els.confirmStudentImportBtn.disabled = true;
      if (dropWorkbook) {
        studentRosterWorkbook = null;
        els.studentImportSheet.innerHTML = '<option value="">Önce dosya seçin</option>';
        els.studentImportSheet.disabled = true;
      }
    }

    function extractStudentRoster(rows) {
      const aliases = {
        schoolNo: ['NO', 'OKUL NO', 'OKUL NUMARASI', 'OGRENCI NO', 'OGRENCI NUMARASI', 'NUMARA', 'NUMARASI'],
        firstName: ['AD', 'ADI', 'OGRENCI ADI', 'OGRENCININ ADI', 'ISIM'],
        lastName: ['SOYAD', 'SOYADI', 'OGRENCI SOYADI', 'OGRENCININ SOYADI', 'SOYISIM'],
        fullName: ['AD SOYAD', 'ADI SOYADI', 'ADISOYADI', 'AD VE SOYAD', 'ADI VE SOYADI', 'OGRENCI', 'OGRENCI AD SOYAD', 'OGRENCI ADI SOYADI', 'OGRENCININ ADI SOYADI'],
        className: ['SINIF', 'SINIFI', 'SINIF SUBE', 'SINIFI SUBESI', 'SUBE', 'SUBESI']
      };
      let header = null;
      let start = 0;
      for (let index = 0; index < Math.min(rows.length, 30); index += 1) {
        const columns = {};
        (rows[index] || []).forEach((cell, column) => {
          const label = normalize(cell);
          for (const [key, names] of Object.entries(aliases)) if (names.includes(label)) columns[key] = column;
        });
        if (columns.fullName !== undefined || (columns.firstName !== undefined && columns.lastName !== undefined)) {
          header = columns; start = index + 1; break;
        }
      }
      if (!header) throw new Error('Ad ve Soyad veya Ad Soyad başlıkları bulunamadı. Boş Excel şablonunu kullanabilirsiniz.');
      const students = [];
      for (let index = start; index < rows.length; index += 1) {
        const row = rows[index] || [];
        if (!row.some(cell => cleanCell(cell))) continue;
        const read = key => header[key] === undefined ? '' : cleanName(row[header[key]]);
        let firstName = read('firstName');
        let lastName = read('lastName');
        if (!firstName && header.fullName !== undefined) {
          const parts = read('fullName').split(' ').filter(Boolean);
          firstName = parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0] || '';
          lastName = parts.length > 1 ? parts.at(-1) : '';
        }
        const name = normalize(`${firstName} ${lastName}`);
        if (['TOPLAM', 'GENEL TOPLAM', 'AD SOYAD', 'ADI SOYADI'].includes(name)) continue;
        students.push({sourceRow: index + 1, schoolNo: read('schoolNo'), firstName, lastName: lastName.toLocaleUpperCase('tr-TR'), className: read('className')});
      }
      if (!students.length) throw new Error('Dosyada öğrenci satırı bulunamadı.');
      return students;
    }

    function rosterNumber(value) {
      const number = cleanCell(value).replace(/\s+/g, '');
      return /^\d+$/.test(number) ? number.replace(/^0+(?=\d)/, '') : normalize(number);
    }

    function studentRosterSignature(classId) {
      return JSON.stringify(state.students.filter(student => student.classId === classId)
        .map(student => [student.id, student.schoolNo, student.firstName, student.lastName]).sort((a,b) => String(a[0]).localeCompare(String(b[0]))));
    }

    function buildStudentRosterPlan(rows, classId) {
      if (!state.classes.some(item => item.id === classId)) throw new Error('Öğrencilerin ekleneceği sınıfı seçin.');
      const students = state.students.filter(student => student.classId === classId);
      const seenNumbers = new Set();
      const seenNames = new Set();
      const matchedStudents = new Set();
      const namesWithNumber = new Set(rows.filter(row => rosterNumber(row.schoolNo)).map(row => normalize(`${row.firstName} ${row.lastName}`)));
      const entries = rows.map(row => {
        const name = normalize(`${row.firstName} ${row.lastName}`);
        const number = rosterNumber(row.schoolNo);
        const entry = {...row, action: 'add', studentId: null, selected: true, reason: 'Eklenecek'};
        const skip = reason => ({...entry, action: 'skip', selected: false, reason});
        if (!row.firstName || [row.firstName, row.lastName, row.schoolNo].some(value => String(value).length > 150)) return skip('Ad eksik veya alan çok uzun');
        if (!number && namesWithNumber.has(name)) return skip('Aynı öğrencinin okul numaralı satırı kullanılacak');
        if ((number && seenNumbers.has(number)) || (!number && seenNames.has(name))) return skip('Dosyada tekrar eden öğrenci');
        if (number) seenNumbers.add(number);
        seenNames.add(name);
        const byNumber = number ? students.filter(student => rosterNumber(student.schoolNo) === number) : [];
        const byName = students.filter(student => normalize(fullName(student)) === name);
        if (byNumber.length > 1 || (!byNumber.length && byName.length > 1)) return skip('Birden fazla kayıt eşleşiyor; elle kontrol edin');
        if (byNumber.length) {
          if (normalize(fullName(byNumber[0])) !== name) return skip('Okul numarası başka bir öğrenciye ait');
          return skip('Bu sınıfta zaten kayıtlı');
        }
        if (byName.length) {
          const student = byName[0];
          if (number && student.schoolNo && rosterNumber(student.schoolNo) !== number) return skip('Aynı isimde farklı okul numarası; elle kontrol edin');
          if (number && !student.schoolNo) {
            if (matchedStudents.has(student.id)) return skip('Aynı öğrenci dosyada birden fazla kez eşleşiyor');
            matchedStudents.add(student.id);
            return {...entry, action:'complete', studentId:student.id, reason:'Eksik okul numarası tamamlanacak'};
          }
          return skip('Bu sınıfta zaten kayıtlı');
        }
        return entry;
      });
      // Two new pupils with the same name and different numbers are ambiguous,
      // but both can be valid. Repeated numbers are never imported twice.
      return {classId, rows, entries, signature: studentRosterSignature(classId)};
    }

    async function previewStudentRosterImport() {
      const file = els.studentRosterFile.files?.[0];
      const version = ++studentImportVersion;
      pendingStudentImport = null;
      els.confirmStudentImportBtn.disabled = true;
      els.studentImportPreview.replaceChildren();
      if (!file) { els.studentImportSummary.textContent = 'Önce öğrenci listesini seçin.'; return; }
      if (file.size > 8 * 1024 * 1024) { els.studentImportSummary.textContent = 'Dosya en fazla 8 MB olabilir.'; return; }
      if (!window.XLSX) { els.studentImportSummary.textContent = 'Excel okuma aracı yüklenemedi. Sayfayı yenileyin.'; return; }
      const classId = els.studentImportClass.value;
      els.studentImportSummary.textContent = 'Dosya inceleniyor…';
      try {
        if (!studentRosterWorkbook || studentRosterWorkbook.file !== file) {
          const buffer = await file.arrayBuffer();
          if (version !== studentImportVersion) return;
          const workbook = XLSX.read(buffer, {type:'array', cellDates:true, sheetRows:5032, cellFormula:false, cellHTML:false});
          studentRosterWorkbook = {file, workbook};
          els.studentImportSheet.innerHTML = workbook.SheetNames.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
          els.studentImportSheet.disabled = workbook.SheetNames.length < 2;
        }
        const workbook = studentRosterWorkbook.workbook;
        const sheet = workbook.Sheets[els.studentImportSheet.value];
        if (!sheet) throw new Error('Çalışma sayfası bulunamadı.');
        const range = sheet['!fullref'] || sheet['!ref'];
        if (range && XLSX.utils.decode_range(range).e.r >= 5031) throw new Error('Tek seferde en fazla 5.000 öğrenci aktarılabilir. Dosyayı bölerek yükleyin.');
        const rows = XLSX.utils.sheet_to_json(sheet, {header:1, defval:'', raw:false});
        const students = extractStudentRoster(rows);
        if (students.length > 5000) throw new Error('Tek seferde en fazla 5.000 öğrenci aktarılabilir.');
        pendingStudentImport = buildStudentRosterPlan(students, classId);
        renderStudentRosterPreview();
      } catch (error) {
        if (version === studentImportVersion) els.studentImportSummary.textContent = error.message || 'Öğrenci listesi okunamadı.';
      }
    }

    function renderStudentRosterPreview() {
      const plan = pendingStudentImport;
      if (!plan) return;
      const classInfo = state.classes.find(item => item.id === plan.classId);
      const eligible = plan.entries.filter(entry => entry.action !== 'skip');
      const refreshSelection = () => {
        const count = plan.entries.filter(entry => entry.selected && entry.action !== 'skip').length;
        els.studentImportSummary.textContent = `${classLabel(classInfo)} · ${count} seçili · ${eligible.length} eklenebilir / tamamlanabilir · ${plan.entries.length - eligible.length} atlanacak`;
        els.confirmStudentImportBtn.disabled = count === 0;
      };
      els.studentImportPreview.innerHTML = `<table><thead><tr><th>Seç</th><th>Satır</th><th>Okul No</th><th>Ad Soyad</th><th>Dosyadaki sınıf</th><th>Durum</th></tr></thead><tbody>${plan.entries.map((entry,index) => `<tr>
        <td><input type="checkbox" data-roster-row="${index}" aria-label="${escapeHtml(`${entry.firstName} ${entry.lastName}`)} seç" ${entry.selected ? 'checked' : ''} ${entry.action === 'skip' ? 'disabled' : ''}></td>
        <td>${entry.sourceRow}</td><td>${escapeHtml(entry.schoolNo || '-')}</td><td>${escapeHtml(`${entry.firstName} ${entry.lastName}`)}</td><td>${escapeHtml(entry.className || '-')}</td><td>${escapeHtml(entry.reason)}</td></tr>`).join('')}</tbody></table>`;
      els.studentImportPreview.querySelectorAll('[data-roster-row]').forEach(input => input.addEventListener('change', () => {
        plan.entries[Number(input.dataset.rosterRow)].selected = input.checked;
        refreshSelection();
      }));
      refreshSelection();
    }

    function commitStudentRosterImport() {
      const plan = pendingStudentImport;
      if (!plan || !state.classes.some(item => item.id === plan.classId)) return;
      if (plan.signature !== studentRosterSignature(plan.classId)) {
        pendingStudentImport = buildStudentRosterPlan(plan.rows, plan.classId);
        renderStudentRosterPreview();
        toast('Sınıf listesi değişti. Önizlemeyi yeniden kontrol edip onaylayın.');
        return;
      }
      const selected = plan.entries.filter(entry => entry.selected && entry.action !== 'skip');
      if (!selected.length) return;
      if (state.activeClassId !== plan.classId && !canDiscardManualExam()) return;
      const previous = state.students;
      const previousClass = state.activeClassId;
      const next = previous.slice();
      let added = 0, completed = 0;
      selected.forEach(entry => {
        if (entry.action === 'complete') {
          const index = next.findIndex(student => student.id === entry.studentId && student.classId === plan.classId);
          next[index] = {...next[index], schoolNo:entry.schoolNo};
          completed += 1;
        } else {
          next.push({...blankStudent(), classId:plan.classId, firstName:entry.firstName, lastName:entry.lastName, schoolNo:entry.schoolNo});
          added += 1;
        }
      });
      state.students = next;
      state.activeClassId = plan.classId;
      if (!saveState()) { state.students = previous; state.activeClassId = previousClass; return; }
      if (previousClass !== plan.classId) resetManualExam();
      selectedStudentIds.clear();
      clearStudentRosterImport();
      renderAll();
      els.studentImportSummary.textContent = `${added} öğrenci eklendi, ${completed} öğrencinin okul numarası tamamlandı.`;
      toast('Öğrenci listesi kaydedildi.');
    }

    function downloadStudentRosterTemplate() {
      if (!window.XLSX) { toast('Excel aracı yüklenemedi.'); return; }
      downloadRosterWorkbook([['Okul No', 'Ad', 'Soyad']], 'ogrenci-listesi-sablonu.xlsx');
    }

    function exportStudentRoster() {
      if (!window.XLSX || !activeStudents().length) { toast('Bu sınıfta dışa aktarılacak öğrenci yok veya Excel aracı yüklenemedi.'); return; }
      const rows = [['Okul No', 'Ad', 'Soyad', 'Sınıf'], ...activeStudents().map(student => [student.schoolNo || '', student.firstName || '', student.lastName || '', classLabel(activeClass())])];
      downloadRosterWorkbook(rows, `ogrenci-listesi-${safeFileName(classLabel(activeClass()))}.xlsx`);
    }

    function downloadRosterWorkbook(rows, fileName) {
      const workbook = XLSX.utils.book_new();
      const sheet = XLSX.utils.aoa_to_sheet(rows);
      sheet['!cols'] = [{wch:12}, {wch:24}, {wch:24}, {wch:24}];
      XLSX.utils.book_append_sheet(workbook, sheet, 'Öğrenciler');
      downloadBlob(new Blob([XLSX.write(workbook, {bookType:'xlsx',type:'array'})], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), fileName);
    }

    function resetExamImport() {
      examImportVersion += 1;
      pendingImport = null;
      examColumnDraft = null;
      if (els.examColumnMapping) els.examColumnMapping.hidden = true;
      els.examImportSheet.innerHTML = '<option value="">Otomatik bul</option>';
      els.examImportSheet.disabled = true;
      els.importSummary.textContent = '';
    }

    async function openExamColumnMapping() {
      const file = els.excelFile.files?.[0];
      if (!file || !window.XLSX) { toast('Önce Excel dosyasını seçin.'); return; }
      const version = ++examImportVersion;
      pendingImport = null;
      try {
        if (file.size > 10 * 1024 * 1024) throw new Error('Dosya 10 MB sınırını aşıyor.');
        const buffer = await file.arrayBuffer();
        if (version !== examImportVersion) return;
        const workbook = XLSX.read(buffer, {type:'array',cellDates:true,sheetRows:5032,cellFormula:false,cellHTML:false});
        const chosen = els.examImportSheet.value;
        els.examImportSheet.innerHTML = '<option value="">Sayfa seçin</option>' + workbook.SheetNames.map(name=>`<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
        els.examImportSheet.disabled = workbook.SheetNames.length <= 1;
        const sheetName = workbook.SheetNames.includes(chosen) ? chosen : workbook.SheetNames.length === 1 ? workbook.SheetNames[0] : '';
        els.examImportSheet.value = sheetName;
        if (!sheetName) throw new Error('Birden fazla sayfa var. Önce Excel sayfasını seçin.');
        const sheet = workbook.Sheets[sheetName];
        const range = sheet['!ref'] && XLSX.utils.decode_range(sheet['!ref']);
        if (!range || range.e.r >= 5031 || range.e.c >= 256) throw new Error('Dosya boş veya 5.000 öğrenci / 256 sütun sınırını aşıyor.');
        const rows = XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',range:0});
        applyMergedCells(rows,sheet['!merges'] || []);
        examColumnDraft = {file,rows,sheetName,columnCount:range.e.c + 1,version};
        let detected;
        try { detected = detectExamStructure(rows); } catch { /* The teacher can map unrecognized headings. */ }
        els.mappingHeaderRow.value = String(detected?.dataStart || 1);
        els.mappingSubjects.innerHTML = '';
        els.examColumnMapping.hidden = false;
        renderExamMappingColumns();
        const identity = detected?.identity;
        els.mappingName.value = String(identity?.fullName ?? identity?.firstName ?? '');
        els.mappingSurname.value = String(identity?.fullName == null ? identity?.lastName ?? '' : '');
        els.mappingSchoolNo.value = String(identity?.schoolNo ?? '');
        els.mappingClass.value = String(identity?.className ?? '');
        els.mappingSchool.value = String(identity?.schoolName ?? '');
        els.mappingProvince.value = String(identity?.provinceName ?? '');
        if (detected?.groups.length) detected.groups.forEach(group => addExamMappingSubject(group));
        else addExamMappingSubject();
      } catch (error) { if (version === examImportVersion) els.importSummary.textContent = error.message; }
    }

    function examColumnOptions(selected = '') {
      if (!examColumnDraft) return '';
      const headerIndex = Math.max(0,Math.min(29,Number(els.mappingHeaderRow.value || 1)-1));
      const header = examColumnDraft.rows[headerIndex] || [];
      return '<option value="">Seçin</option>' + Array.from({length:examColumnDraft.columnCount},(_,index)=>
        `<option value="${index}" ${String(selected) === String(index) ? 'selected' : ''}>${XLSX.utils.encode_col(index)} · ${escapeHtml(cleanName(header[index] || examColumnDraft.rows[headerIndex - 1]?.[index] || 'Başlıksız').slice(0,100))}</option>`).join('');
    }

    function renderExamMappingColumns() {
      if (!examColumnDraft) return;
      els.mappingHeaderRow.value = String(Math.max(1,Math.min(30,Math.trunc(Number(els.mappingHeaderRow.value)||1))));
      [els.mappingName,els.mappingSchoolNo,els.mappingSurname,els.mappingClass,els.mappingSchool,els.mappingProvince,...els.mappingSubjects.querySelectorAll('[data-mapping-kind]')].forEach(select=>{
        const value = select.value;
        select.innerHTML = examColumnOptions(value);
      });
      const start = Number(els.mappingHeaderRow.value)-1;
      els.mappingSample.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Satır</th>${Array.from({length:examColumnDraft.columnCount},(_,c)=>`<th>${XLSX.utils.encode_col(c)}</th>`).join('')}</tr></thead><tbody>${examColumnDraft.rows.slice(start,start+6).map((row,index)=>`<tr><th>${start+index+1}</th>${Array.from({length:examColumnDraft.columnCount},(_,c)=>`<td>${escapeHtml(String(row[c] ?? '').slice(0,200))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }

    function addExamMappingSubject(group = {}) {
      if (!examColumnDraft || els.mappingSubjects.children.length >= 20) return;
      const row = document.createElement('div');
      row.className = 'mapping-subject-row';
      row.innerHTML = `
        <label>Ders<input data-mapping-subject placeholder="Ders adı" maxlength="80" value="${escapeHtml(group.subject || "")}"></label>
        <label>Sonuç biçimi<select data-mapping-mode><option value="split">Ayrı sütunlar</option><option value="net">Net / D / Y tek hücrede</option><option value="dy">D / Y tek hücrede</option></select></label>
        <label>Soru sayısı<input data-mapping-count type="number" min="1" max="1000" value="${group.count || ""}" placeholder="Boş sütunu yoksa"></label>
        ${Object.entries({d:"Doğru", y:"Yanlış", b:"Boş", compact:"Sonuç sütunu"}).map(([key,label]) => `<label data-mapping-column="${key}">${label}<select data-mapping-kind="${key}">${examColumnOptions(key === "compact" && group.compact ? group.start : group[key + "Col"])}</select></label>`).join("")}
        <button type="button" class="danger-btn" aria-label="Ders eşleştirmesini kaldır" title="Dersi kaldır">×</button>`;
      const mode = row.querySelector('[data-mapping-mode]');
      mode.value = group.compact === 'dy' ? 'dy' : group.compact ? 'net' : 'split';
      const renderMode = () => row.querySelectorAll('[data-mapping-column]').forEach(label => {
        label.hidden = (label.dataset.mappingColumn === 'compact') === (mode.value === 'split');
      });
      mode.addEventListener('change', renderMode);
      renderMode();
      row.querySelector('button').addEventListener('click',()=>row.remove());
      els.mappingSubjects.appendChild(row);
    }

    function mappedExamData() {
      const draft = examColumnDraft;
      if (!draft || draft.file !== els.excelFile.files?.[0] || draft.version !== examImportVersion) throw new Error('Dosya veya sayfa değişti. Sütunları yeniden eşleştirin.');
      if (els.mappingName.value === '') throw new Error('Öğrenci adı sütununu seçin.');
      const column = select => select.value === '' ? null : Number(select.value);
      const identity = {order:null,fullName:els.mappingSurname.value === '' ? column(els.mappingName) : null,
        firstName:els.mappingSurname.value !== '' ? column(els.mappingName) : null,lastName:column(els.mappingSurname),
        schoolNo:column(els.mappingSchoolNo),className:column(els.mappingClass),schoolName:column(els.mappingSchool),provinceName:column(els.mappingProvince)};
      const used = new Set();
      Object.values(identity).filter(value=>value !== null).forEach(value=>{if(used.has(value))throw new Error('Kimlik alanları aynı sütun olamaz.');used.add(value);});
      const groups = Array.from(els.mappingSubjects.children).map(row=>{
        const subject = canonicalExamSubject(row.querySelector('[data-mapping-subject]').value);
        if (!subject) throw new Error('Her dersin adını yazın.');
        const group = {subject};
        const mode = row.querySelector('[data-mapping-mode]').value;
        const rawCount = row.querySelector('[data-mapping-count]').value;
        const count = examCountValue(rawCount);
        if (rawCount && (!count || count > 1000)) throw new Error(subject + ': Soru sayısı 1 ile 1000 arasında olmalı.');
        group.count = count;
        const getColumn = key => {
          const select = row.querySelector('[data-mapping-kind="' + key + '"]');
          if (select.value === '') return undefined;
          const column = Number(select.value);
          if (used.has(column)) throw new Error('Bir sütun birden fazla alana atanamaz.');
          used.add(column);
          return column;
        };
        if (mode === 'net' || mode === 'dy') {
          group.compact = mode;
          group.start = getColumn('compact');
          if (group.start === undefined || !count) throw new Error(subject + ': Sonuç sütununu ve soru sayısını seçin.');
        } else {
          for (const key of ['d','y','b']) group[key + 'Col'] = getColumn(key);
          if (!isCompleteExamGroup(group)) throw new Error(subject + ': D/Y/B sütunlarını seçin. Boş sütunu yoksa soru sayısını girin.');
        }
        return group;
      });
      if (!groups.length || new Set(groups.map(group=>normalize(group.subject))).size !== groups.length) throw new Error('En az bir ders gerekli; ders adları tekrar edemez.');
      const students = extractExamStudents(draft.rows,{identity,groups,dataStart:Number(els.mappingHeaderRow.value)},{editable:true});
      if (!students.length) throw new Error('Öğrenci satırı bulunamadı. Başlık satırını kontrol edin.');
      return {students,subjects:groups.map(group=>group.subject),sheetName:draft.sheetName,formatNote:'Öğretmenin seçtiği sütun eşleştirmesi uygulandı.'};
    }

    function applyExamColumnMapping() {
      try { const parsed = mappedExamData(); importExamFromExcel({parsed}); }
      catch(error) { toast(error.message); }
    }

    function parseLongExamRows(rows, options = {}) {
      for (let r = 0; r < Math.min(rows.length,30); r++) {
        const labels = (rows[r] || []).map(normalize);
        const subjectCol = labels.findIndex(label=>['DERS','DERS ADI','BRANS','SUBJECT'].includes(label));
        const dCol = labels.findIndex(isD), yCol = labels.findIndex(isY), bCol = labels.findIndex(isB);
        const nameCol = labels.findIndex(label=>['AD SOYAD','ADI SOYADI','OGRENCI','OGRENCI ADI SOYADI','STUDENT'].includes(label));
        if ([subjectCol,dCol,yCol,bCol,nameCol].some(col=>col < 0)) continue;
        const schoolNo = labels.findIndex(label=>['OKUL NO','OGRENCI NO','NUMARA'].includes(label));
        const identity = {fullName:nameCol,schoolNo:schoolNo < 0 ? null : schoolNo};
        const grouped = new Map(), subjects = new Set();
        for (let i=r+1;i<rows.length;i++) {
          const row=rows[i] || [], names=getStudentNamesFromRow(row,identity);
          const subject=canonicalExamSubject(row[subjectCol]);
          if (!names.firstName || !subject || isTotalLabel(subject) || ['ORTALAMA','GENEL ORTALAMA'].includes(normalize(fullName(names)))) continue;
          const number=names.schoolNo || (schoolNo < 0 ? '' : cleanCell(row[schoolNo]));
          const key=JSON.stringify([rosterNumber(number),normalize(fullName(names))]);
          let student=grouped.get(key);
          if(!student) {student={...names,schoolNo:number,subjects:{},hasScores:false,sourceRow:i+1};grouped.set(key,student);}
          if (student.subjects[subject]) throw new Error(`${i+1}. satır: ${fullName(names)} için ${subject} tekrarlanıyor.`);
          const values=[row[dCol],row[yCol],row[bCol]];
          if(values.every(value=>cleanCell(value)==='')) continue;
          const counts=values.map(examCountValue);
          const valid=counts.every(value=>value!==null);
          if(!valid && !options.editable) throw new Error(`${i+1}. satır: D/Y/B pozitif tam sayı veya sıfır olmalı.`);
          student.subjects[subject]=Object.fromEntries(['d','y','b'].map((key,index)=>[key,valid?counts[index]:values[index]]));
          student.hasScores=true;subjects.add(subject);
        }
        return {subjects:Array.from(subjects),students:Array.from(grouped.values())};
      }
      return null;
    }

    function downloadExamTemplate() {
      if (!window.XLSX) { toast('Excel aracı yüklenemedi.'); return; }
      const rows = [['Okul No', 'Ad Soyad', 'Türkçe D', 'Türkçe Y', 'Türkçe B', 'Matematik D', 'Matematik Y', 'Matematik B', 'Hayat Bilgisi D', 'Hayat Bilgisi Y', 'Hayat Bilgisi B']];
      activeStudents().forEach(student => rows.push([student.schoolNo || '', fullName(student)]));
      const workbook = XLSX.utils.book_new();
      const sheet = XLSX.utils.aoa_to_sheet(rows);
      sheet['!cols'] = rows[0].map((_, i) => ({ wch: i === 1 ? 30 : 18 }));
      XLSX.utils.book_append_sheet(workbook, sheet, 'Sınav Sonuçları');
      downloadBlob(new Blob([XLSX.write(workbook, {bookType:'xlsx',type:'array'})], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), 'sinav-sonuclari-sablonu.xlsx');
    }

    async function parseExcelFile(file, version = examImportVersion, options = {}) {
      if (file.size > 10 * 1024 * 1024) throw new Error('Dosya 10 MB sınırını aşıyor. Yalnız sonuç tablosunu içeren bir dosya seçin.');
      const buffer = await file.arrayBuffer();
      if (version !== examImportVersion) throw new Error('Dosya seçimi değişti.');
      const workbook = XLSX.read(buffer, { type: 'array', cellDates: true, sheetRows: 5032, cellFormula: false, cellHTML: false });
      const chosen = els.examImportSheet?.value || '';
      if (els.examImportSheet) {
        els.examImportSheet.innerHTML = '<option value="">Otomatik bul</option>' + workbook.SheetNames.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
        els.examImportSheet.disabled = workbook.SheetNames.length <= 1;
        els.examImportSheet.value = chosen;
      }
      if (chosen) {
        if (!workbook.SheetNames.includes(chosen)) throw new Error('Seçilen sayfa bu dosyada yok. Dosyayı yeniden seçin.');
        return parseExamSheet(workbook.Sheets[chosen], chosen, options);
      }
      const candidates = [];
      const errors = [];
      for (const name of workbook.SheetNames) {
        try { candidates.push(parseExamSheet(workbook.Sheets[name], name, options)); }
        catch (error) { errors.push(`${name}: ${error.message}`); }
      }
      if (!candidates.length) throw new Error(errors.slice(0, 3).join(' · '));
      let selected = candidates[0];
      if (candidates.length > 1) {
        const section = examClassSection(activeClass()?.name);
        const matches = section && els.examScope?.value === 'class' ? candidates.filter(candidate =>
          examClassSection(candidate.sheetName) === section &&
          candidate.students.some(student => examClassSection(student.className) === section) &&
          candidate.students.every(student => !examClassSection(student.className) || examClassSection(student.className) === section)
        ) : [];
        if (matches.length !== 1) throw new Error('Birden fazla sonuç sayfası bulundu. Excel sayfasını seçip tekrar kontrol edin.');
        [selected] = matches;
      }
      if (els.examImportSheet) els.examImportSheet.value = selected.sheetName;
      return selected;
    }

    function parseExamSheet(sheet, sheetName, options = {}) {
      const range = sheet['!ref'] && XLSX.utils.decode_range(sheet['!ref']);
      if (range && (range.e.r >= 5031 || range.e.c >= 256)) throw new Error('En fazla 5.000 öğrenci ve 256 sütun okunabilir. Dosyayı bölerek yükleyin.');
      // Start at A1 even if the file's used range starts at A2; keep source row numbers.
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', range: 0 });
      applyMergedCells(rows, sheet["!merges"] || []);
      const long = parseLongExamRows(rows, options);
      const structure = long ? null : detectExamStructure(rows);
      const students = long ? long.students : extractExamStudents(rows, structure, options);
      if (!students.length) throw new Error('Öğrenci satırı bulunamadı.');
      const subjects = long ? long.subjects : structure.groups.map(group => group.subject);
      if (new Set(subjects.map(normalize)).size !== subjects.length) throw new Error('Aynı ders birden fazla kez bulundu. Ders başlıklarını kontrol edin.');
      const formatNote = long ? 'Öğrenci / ders satırlarından birleştirildi.' : [
        structure.formatNote || 'D/Y/B sütunları okundu; toplam ve yüzde ayrı ders olarak alınmadı.',
        structure.identity.inferred ? 'Ad, soyad ve okul no sütunları satır düzeninden belirlendi; eşleşmeleri kontrol edin.' : ''
      ].filter(Boolean).join(' ');
      return { subjects, students, sheetName, formatNote };
    }

    function applyMergedCells(rows, merges) {
      merges.forEach((merge) => {
        if (merge.e.r >= 5032 || merge.e.c >= 256) throw new Error('Birleştirilmiş hücre aralığı çok büyük. Yalnız sonuç tablosunu yükleyin.');
        const value = rows[merge.s.r]?.[merge.s.c];
        if (value === undefined || value === "") return;
        for (let r = merge.s.r; r <= merge.e.r; r += 1) {
          rows[r] = rows[r] || [];
          for (let c = merge.s.c; c <= merge.e.c; c += 1) if (rows[r][c] === '' || rows[r][c] === undefined) rows[r][c] = value;
        }
      });
    }

    function detectExamStructure(rows) {
      const candidates = [];
      for (let r = 0; r < Math.min(30, rows.length - 1); r += 1) {
        const candidateGroups = detectSubjectGroups(rows[r], rows[r + 1]);
        if (candidateGroups.length) {
          try {
            const identity = detectIdentityColumns(rows, r + 1, Math.min(...candidateGroups.map(group => group.start)));
            candidates.push({ subjectRow: r, subRow: r + 1, groups: candidateGroups, identity, dataStart: r + 2 });
          } catch { /* Keep looking after a title or a non-result table. */ }
        }
      }
      candidates.push(detectFlatExamStructure(rows));
      let compactError;
      try { candidates.push(detectCompactExamStructure(rows)); } catch (error) { compactError = error; }
      const best = candidates.filter(Boolean).sort((a, b) =>
        b.groups.length - a.groups.length || Number(Boolean(a.identity.inferred)) - Number(Boolean(b.identity.inferred)) || a.dataStart - b.dataStart)[0];
      if (!best && compactError) throw compactError;
      if (!best) throw new Error('Öğrenci ve ders sonuç sütunları tanınamadı. Sütunları elle eşleştirin.');
      const incomplete = best.groups.filter(group => !group.compact && !isCompleteExamGroup(group));
      if (incomplete.length) throw new Error('Eksik veya tekrar eden D/Y/B sütunu: ' + incomplete.map(group => group.subject).join(', ') + '. Boş sütunu yoksa soru sayısını belirtin.');
      return best;
    }

    function canonicalExamSubject(value, knownOnly = false) {
      const raw = cleanName(value);
      const key = normalize(raw).replace(/\b(?:DERSI|TESTI)\b/g, '').trim();
      const aliases = {
        TUR: 'TÜRKÇE', TR: 'TÜRKÇE', TURKCE: 'TÜRKÇE',
        MAT: 'MATEMATİK', MATEMATIK: 'MATEMATİK',
        HAY: 'HAYAT BİLGİSİ', HAYAT: 'HAYAT BİLGİSİ', HB: 'HAYAT BİLGİSİ', 'H B': 'HAYAT BİLGİSİ', 'HAYAT BIL': 'HAYAT BİLGİSİ', 'HAYAT BILGISI': 'HAYAT BİLGİSİ',
        FEN: 'FEN BİLİMLERİ', FB: 'FEN BİLİMLERİ', 'FEN BIL': 'FEN BİLİMLERİ', 'FEN BILIMLERI': 'FEN BİLİMLERİ', 'FEN VE TEKNOLOJI': 'FEN BİLİMLERİ',
        SOS: 'SOSYAL BİLGİLER', SOSYAL: 'SOSYAL BİLGİLER', SB: 'SOSYAL BİLGİLER', 'SOS BIL': 'SOSYAL BİLGİLER', 'SOSYAL BIL': 'SOSYAL BİLGİLER', 'SOSYAL BILGILER': 'SOSYAL BİLGİLER',
        DIN: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', DKAB: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', 'D K A B': 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', 'DIN KULTURU': 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', 'DIN KULTURU VE AHLAK BILGISI': 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ',
        ING: 'İNGİLİZCE', ENG: 'İNGİLİZCE', INGILIZCE: 'İNGİLİZCE', ENGLISH: 'İNGİLİZCE',
        INK: 'İNKILAP TARİHİ', INKILAP: 'İNKILAP TARİHİ', 'INKILAP TARIHI': 'İNKILAP TARİHİ', 'T C INKILAP TARIHI VE ATATURKCULUK': 'İNKILAP TARİHİ'
      };
      return Object.hasOwn(aliases, key) ? aliases[key] : knownOnly ? '' : raw.toLocaleUpperCase('tr-TR');
    }

    function examScoreMetric(value) {
      const label = normalize(value);
      if (/^(D|DOGRU|DOGRU SAYISI|DOGRU ADET|D DOGRU|DOGRU D|CORRECT)$/.test(label)) return 'd';
      if (/^(Y|YANLIS|YANLIS SAYISI|YANLIS ADET|Y YANLIS|YANLIS Y|WRONG|INCORRECT)$/.test(label)) return 'y';
      if (/^(B|BOS|BOS SAYISI|BOS ADET|B BOS|BOS B|CEVAPSIZ|BLANK|UNANSWERED)$/.test(label)) return 'b';
      return '';
    }

    function addExamMetric(group, metric, col) {
      const key = metric + 'Col';
      if (group[key] !== undefined) group.ambiguous = true;
      else group[key] = col;
    }

    function detectFlatExamStructure(rows) {
      for (let r = 0; r < Math.min(rows.length, 30); r += 1) {
        const row = rows[r] || [];
        const found = new Map();
        row.forEach((cell, c) => {
          const parsed = parseFlatScoreHeader(cell);
          if (!parsed) return;
          const key = normalize(parsed.subject);
          if (!found.has(key)) found.set(key, { subject: parsed.subject, start: c, count: parsed.count });
          const group = found.get(key);
          if (parsed.count && group.count && group.count !== parsed.count) group.ambiguous = true;
          group.count ||= parsed.count;
          addExamMetric(group, parsed.metric, c);
        });
        const groups = [...found.values()];
        if (!groups.some(isCompleteExamGroup)) continue;
        let identity;
        try { identity = detectIdentityColumns(rows, r, groups[0].start); } catch { continue; }
        return { subjectRow: r, subRow: r, groups, identity, dataStart: r + 1 };
      }
      return null;
    }

    function isCompleteExamGroup(group) {
      return !group.ambiguous && group.dCol !== undefined && group.yCol !== undefined && (group.bCol !== undefined || group.count);
    }

    function examSubjectHeading(value) {
      const text = cleanName(value).replace(/^(?:ana\s+)?ders\s+listesi\b[\s:–-]*/iu, '');
      const prefix = text.match(/^\(\s*(\d+)(?:\s*soru)?\s*\)\s*(.+)$/i);
      const suffix = text.match(/^(.+?)\s*\(\s*(\d+)(?:\s*soru)?\s*\)$/i);
      const count = Number(prefix?.[1] ?? suffix?.[2]);
      return { label: cleanName(prefix?.[2] ?? suffix?.[1] ?? text), count: Number.isInteger(count) && count > 0 && count <= 1000 ? count : null };
    }

    function numberedExamHeader(value) {
      const match = cleanName(value).match(/^(?:(.+?)\s+)?0?([123])\s*[._:-]\s*([DYB])$/i);
      if (!match || 'DYB'[Number(match[2]) - 1] !== match[3].toUpperCase()) return null;
      return { label: match[1] || '', metric: match[3].toLowerCase() };
    }

    function labelledExamMetric(value, subject) {
      const plain = examScoreMetric(value);
      if (plain) return plain;
      const numbered = numberedExamHeader(value);
      return numbered && (!numbered.label || normalize(canonicalExamSubject(numbered.label)) === normalize(subject)) ? numbered.metric : '';
    }

    function parseFlatScoreHeader(value) {
      const raw = cleanCell(value);
      if (!raw) return null;
      const numbered = numberedExamHeader(raw);
      if (numbered) {
        const { label, count } = examSubjectHeading(numbered.label);
        return label && !isIdentityLabel(label) && !isExamAggregateLabel(label)
          ? { subject: canonicalExamSubject(label), metric: numbered.metric, count } : null;
      }
      // Ranking/percentage columns can end in "B" but are not blank counts.
      if (/\b(?:K\s+B|GR\s+B|G\s+B|N)\s*$/.test(normalize(raw)) || /\s+\d{1,2}\s*[._:-]/.test(raw)) return null;
      const match = raw.match(/(?:^|[\s:_.\/–-])(\(?\s*(?:do[ğg]ru|yanl[ıi][şs]|bo[şs]|cevaps[ıi]z|correct|incorrect|wrong|blank|unanswered|[DYB])(?:\s+(?:say[ıi]s[ıi]|adet))?\s*\)?)$/iu)
        || raw.match(/^((?:do[ğg]ru|yanl[ıi][şs]|bo[şs]|cevaps[ıi]z|correct|incorrect|wrong|blank|unanswered|[DYB])(?:\s+(?:say[ıi]s[ıi]|adet))?)[\s:_.\/–-]+/iu);
      const metric = examScoreMetric(match?.[1]);
      if (!metric) return null;
      const rawSubject = (raw.slice(0, match.index) + raw.slice(match.index + match[0].length)).replace(/^\s*[:_.\/–-]+\s*|\s*[:_.\/–-]+\s*$/g, '');
      const { label, count } = examSubjectHeading(rawSubject);
      if (!label || isIdentityLabel(label) || isExamAggregateLabel(label)) return null;
      return { subject: canonicalExamSubject(label), metric, count };
    }

    function detectSubjectGroups(subjects, subs) {
      const groups = [];
      let group = null;
      for (let c = 0; c < subs.length; c += 1) {
        const { label, count } = examSubjectHeading(subjects[c]);
        if (label) {
          const subject = canonicalExamSubject(label);
          if (isIdentityLabel(label) || isExamAggregateLabel(label) || normalize(label) === normalize(subs[c])) group = null;
          else if (!group || group.subject !== subject) group = { subject, count, start: c };
        }
        const metric = group && labelledExamMetric(subs[c], group.subject);
        if (!metric) continue;
        if (!group) continue;
        if (!groups.includes(group)) groups.push(group);
        addExamMetric(group, metric, c);
      }
      return groups.some(isCompleteExamGroup) ? groups : [];
    }

    function detectCompactExamStructure(rows) {
      // A known publisher layout: (question count) subject, then Net / D / Y
      // in one cell. Never guess that an arbitrary three-number cell is D/Y/B.
      for (let r = 0; r < Math.min(rows.length, 30); r++) {
        const groups = [];
        const unknown = [];
        let aggregate = null;
        let hasScoreSubheading = false;
        const below = rows[r + 1] || [];
        (rows[r] || []).forEach((cell, c) => {
          const { label, count } = examSubjectHeading(cell);
          if (!count) return;
          const format = value => /^(NET D Y|NET DOGRU YANLIS)$/.test(normalize(value)) ? 'net'
            : /^(D Y|DOGRU YANLIS)$/.test(normalize(value)) ? 'dy' : '';
          const subFormat = format(below[c]);
          const nextFormat = !cleanCell(rows[r][c + 1]) && format(below[c + 1]) === 'dy' ? 'dy' : '';
          const compact = subFormat || nextFormat || 'net';
          hasScoreSubheading ||= Boolean(subFormat || nextFormat);
          const start = nextFormat && !subFormat ? c + 1 : c;
          const subject = canonicalExamSubject(label, !subFormat && !nextFormat);
          if (isExamAggregateLabel(label)) aggregate ||= { start, count, compact };
          else if (subject) groups.push({ subject, start, count, compact });
          else unknown.push(label);
        });
        if (!groups.length) continue;
        let identity;
        try { identity = detectIdentityColumns(rows, r, groups[0].start); } catch { continue; }
        if (unknown.length || (aggregate && aggregate.count !== groups.reduce((sum, g) => sum + g.count, 0))) throw new Error('Eksik ders başlığı veya soru sayısı uyuşmazlığı var. Sütunları elle eşleştirin.' + (unknown.length ? ' Tanınmayan başlıklar: ' + unknown.join(', ') : ''));
        return { groups, identity, dataStart: r + (hasScoreSubheading ? 2 : 1), aggregate, formatNote: 'Yayınevi biçimi: doğru/yanlış ayrıldı, boş soru sayısından hesaplandı; genel toplam ayrı ders olarak alınmadı.' };
      }
      return null;
    }

    function isExamAggregateLabel(value) {
      return isTotalLabel(value) || /^(?:LGS|TYT|AYT|GENEL|PUAN|NET|TOTAL|SCORE)$/.test(normalize(value));
    }

    function detectIdentityColumns(rows, subjectRow, firstScoreCol) {
      const identity = { order: 0, schoolNo: null, firstName: null, lastName: null, fullName: null, className: null, schoolName: null, provinceName: null };
      for (let r = Math.max(0, subjectRow - 4); r <= subjectRow; r += 1) {
        for (let c = 0; c < firstScoreCol; c += 1) {
          const label = normalize(rows[r]?.[c] || "");
          const studentNameLabel = !label.includes("OKUL") && !label.includes("SINIF") && !label.includes("SUBE") && label !== "IL" && !label.includes("IL ADI") && !label.includes("SEHIR");
          if (label === "NO" || label.includes("OKUL NO") || label.includes("OKUL NUMARA") || label.includes("OGRENCI NO") || label.includes("NUMARA")) identity.schoolNo = c;
          if (label === "OKUL" || label.includes("OKUL AD")) identity.schoolName = c;
          if (/^(SINIF|SINIFI|SINIF SUBE|SINIF VE SUBE|SUBE|SUBESI|GRP|GRUP|CLASS)$/.test(label)) identity.className = c;
          if (label === "IL" || label === "SEHIR" || label.includes("IL ADI") || label.includes("SEHIR AD")) identity.provinceName = c;
          if (studentNameLabel && /^(AD SOYAD|ADI SOYADI|AD VE SOYAD|ADI VE SOYADI|OGRENCI|OGRENCI BILGILERI|OGRENCI AD SOYAD|OGRENCI ADI SOYADI|OGRENCI ADI VE SOYADI|FULL NAME|STUDENT|STUDENT NAME)$/.test(label)) identity.fullName = c;
          if (studentNameLabel && /^(AD|ADI|OGRENCI ADI|FIRST NAME)$/.test(label)) identity.firstName = c;
          if (studentNameLabel && /^(SOYAD|SOYADI|OGRENCI SOYADI|LAST NAME|SURNAME)$/.test(label)) identity.lastName = c;
        }
      }
      if (identity.fullName === null && identity.firstName === null) {
        if (firstScoreCol === 1) identity.fullName = 0;
        else {
          const inferred = inferExamIdentity(rows, subjectRow + 1, firstScoreCol, identity);
          if (inferred) Object.assign(identity, inferred, { inferred: true });
        }
      }
      if (identity.fullName === null && identity.firstName === null) throw new Error('Öğrenci adı sütunu bulunamadı. Ad Soyad başlığı ekleyin veya sınav şablonunu kullanın.');
      return identity;
    }

    function inferExamIdentity(rows, dataStart, firstScoreCol, identity) {
      if (firstScoreCol < 2 || firstScoreCol > 4) return null;
      const nameCol = firstScoreCol - 2;
      const surnameCol = firstScoreCol - 1;
      const isName = value => /^\p{L}[\p{L}\p{M} .’'-]*$/u.test(cleanName(value));
      const samples = rows.slice(dataStart, dataStart + 35)
        .filter(row => (cleanCell(row[nameCol]) || cleanCell(row[surnameCol])) &&
          row.slice(firstScoreCol).filter(value => examCountValue(value) !== null).length >= 3);
      if (samples.length < 3 || !samples.every(row => isName(row[nameCol]) && isName(row[surnameCol]) &&
        row.slice(0, nameCol).every(value => !cleanCell(value) || /^\d+$/.test(cleanCell(value))))) return null;
      const consecutive = samples.every((row, index) => /^\d+$/.test(cleanCell(row[0])) && Number(row[0]) === Number(samples[0][0]) + index);
      if (nameCol === 2 && !consecutive) return null;
      const schoolNo = identity.schoolNo ?? (nameCol === 2 ? 1 : nameCol === 1 && !consecutive ? 0 : null);
      return { firstName: nameCol, lastName: surnameCol, schoolNo, order: nameCol > 0 && consecutive ? 0 : null };
    }

    function extractExamStudents(rows, structure, options = {}) {
      const students = [];
      for (let r = structure.dataStart; r < rows.length; r += 1) {
        let row = rows[r] || [];
        const sourceRow = r + 1;
        const names = getStudentNamesFromRow(row, structure.identity);
        const firstName = names.firstName;
        const lastName = names.lastName;
        const schoolNo = names.schoolNo || cleanCell(row[structure.identity.schoolNo]);
        const className = cleanName(row[structure.identity.className]);
        const schoolName = cleanName(row[structure.identity.schoolName]);
        const provinceName = cleanName(row[structure.identity.provinceName]);
        const name = cleanName([firstName, lastName].join(' '));
        if (/^(?:(?:GENEL|SINIF|OKUL)\s+)?(?:ORTALAMA(?:SI)?|TOPLAM)(?:\s|$)/.test(normalize(name)) ||
          /^(?:AD SOYAD|ADI SOYADI|OGRENCI|OGRENCI ADI SOYADI)$/.test(normalize(name)) ||
          (!schoolNo && /^(?:EN YUKSEK|EN DUSUK|MAKSIMUM|MINIMUM|STD SAPMA|STANDART SAPMA|MEDYAN)$/.test(normalize(name)))) continue;
        if (!name && !schoolNo && !/^\d+$/.test(cleanCell(row[structure.identity.order]))) continue;
        if (!/\p{L}/u.test(name) && !options.editable) throw new Error((r + 1) + '. satırda öğrenci adı okunamadı.');
        const continuation = name && combineWrappedExamRow(row, rows[r + 1], structure);
        if (continuation) { row = continuation; r++; }

        const subjects = Object.create(null);
        const sourceIssues = Object.create(null);
        const sourceCells = Object.create(null);
        const questionCounts = Object.create(null);
        let hasScores = false;
        structure.groups.forEach((group) => {
          const { subject, count } = group;
          const split = [row[group.dCol], row[group.yCol], row[group.bCol]];
          const original = group.compact ? row[group.start] : split.map(cleanCell).join(' / ');
          if (options.editable && group.compact && cleanCell(original)) sourceCells[subject] = cleanCell(original).slice(0, 160);
          let values = split;
          if (count) questionCounts[subject] = count;
          try {
            if (group.compact) values = readCompactExamScore(original, group, sourceRow);
            else if (group.bCol === undefined && split.some(value => cleanCell(value) !== '')) {
              const [d, y] = split.map(examCountValue);
              values = [split[0], split[1], d !== null && y !== null ? count - d - y : ''];
            }
          } catch (error) {
            if (!options.editable) throw error;
            sourceIssues[subject] = { message: error.message, raw: cleanCell(original).slice(0, 240) };
            values = ['', '', ''];
            hasScores = true;
          }
          const subjectHasScore = values.some(value => cleanCell(value) !== '');
          if (subjectHasScore) {
            const counts = values.map(examCountValue);
            if (counts.some(value => value === null)) {
              if(!options.editable) throw new Error(`${r + 1}. satır, ${group.subject}: D/Y/B alanlarının tümü sıfır veya pozitif tam sayı olmalı. Boş ve okunamayan hücreleri kontrol edin.`);
              subjects[group.subject]={d:values[0],y:values[1],b:values[2]};hasScores=true;return;
            }
            const [safeD, safeY, safeB] = counts;
            const total = safeD + safeY + safeB;
            if (count && count !== total && !options.editable) throw new Error(subject + ': D/Y/B toplamı soru sayısıyla uyuşmuyor.');
            subjects[group.subject] = {
              d: safeD,
              y: safeY,
              b: safeB,
              percent: total ? safeD * 100 / total : null
            };
            hasScores = true;
          }
        });
        if (structure.aggregate && hasScores) {
          const raw = row[structure.aggregate.start];
          let total;
          try {
            total = readCompactExamScore(raw, structure.aggregate, sourceRow);
            if (!examAggregateMatches(total, subjects)) throw new Error(sourceRow + '. satır: Ders sonuçları LGS toplamıyla uyuşmuyor.');
          } catch (error) {
            if (!options.editable) throw error;
            sourceIssues.__total = { message: error.message, raw: cleanCell(raw).slice(0, 240), verify: true, total };
          }
        }

        const student = { schoolNo, firstName, lastName, className, schoolName, provinceName, subjects, hasScores, sourceRow };
        if (options.editable) Object.assign(student, { sourceIssues, sourceCells, questionCounts, sourceIdentity: cleanCell(row[structure.identity.fullName]).slice(0, 160) });
        students.push(student);
      }
      return students;
    }

    function examAggregateMatches(total, subjects) {
      return total?.length === 3 && ['d','y','b'].every((key, i) =>
        Object.values(subjects).reduce((sum, item) => sum + (Number.isSafeInteger(item[key]) ? item[key] : NaN), 0) === total[i]);
    }

    function combineWrappedExamRow(row, next, structure) {
      if (!next || !structure.groups.every(group => group.compact === 'net')) return null;
      const columns = new Set([...structure.groups, ...(structure.aggregate ? [structure.aggregate] : [])].map(group => group.start));
      const filled = next.map((cell, index) => cleanCell(cell) ? index : -1).filter(index => index >= 0);
      if (!filled.length || !filled.every(index => columns.has(index) && /^-?\d+(?:[.,]\d+)?$/.test(cleanCell(row[index]))
        && /^\d+(?:\s+|\s*[\/;|]\s*)\d+$/.test(cleanCell(next[index])))) return null;
      const copy = row.slice();
      filled.forEach(index => { copy[index] = cleanCell(row[index]) + '\n' + cleanCell(next[index]); });
      return copy;
    }

    function examCountValue(value) {
      const text = cleanCell(value);
      if (!/^\d+(?:[.,]0+)?$/.test(text)) return null;
      const number = Number(text.replace(',', '.'));
      return Number.isSafeInteger(number) ? number : null;
    }

    function readCompactExamScore(value, group, sourceRow) {
      const text = cleanName(value).replace(/[−–]/g, '-').replace(/\s*\/\s*|\s*;\s*|\s*\|\s*/g, ' ');
      if (!text) return [];
      const match = group.compact === 'dy' ? text.match(/^(\d+)\s+(\d+)$/) : text.match(/^(-?\d+(?:[.,]\d+)?)\s+(\d+)\s+(\d+)$/);
      if (!match) throw new Error(sourceRow + '. satır, ' + (group.subject || 'LGS toplamı') + ': doğru/yanlış okunamadı. Hücreyi kaynak görselle karşılaştırın.');
      const [d, y] = match.slice(-2).map(Number);
      const net = group.compact === 'dy' ? d : Number(match[1].replace(',', '.'));
      const b = group.count - d - y;
      if (b < 0 || (Math.abs(net - d) > .02 && Math.abs(net - (d - y / 3)) > .02 && Math.abs(net - (d - y / 4)) > .02)) throw new Error(`${sourceRow}. satır, ${group.subject || 'LGS toplamı'}: soru sayısı veya net tutarsız. Kaynak görseli kontrol edin.`);
      return [d, y, b];
    }

    function getStudentNamesFromRow(row, identity) {
      if (identity.fullName !== null && identity.fullName !== undefined) {
        let name = cleanName(row[identity.fullName]);
        const combined = name.match(/^(\d+)(?:\s*[-–—:.)]\s*|\s+)(\p{L}.*)$/u);
        const schoolNo = combined?.[1] || '';
        if (combined) name = combined[2];
        const parts = name.split(" ").filter(Boolean);
        if (parts.length <= 1) return { firstName: parts[0] || "", lastName: "", schoolNo };
        return {
          firstName: parts.slice(0, -1).join(" "),
          lastName: parts.slice(-1).join("").toLocaleUpperCase("tr-TR"), schoolNo
        };
      }
      return {
        firstName: cleanName(row[identity.firstName]),
        lastName: cleanName(row[identity.lastName]).toLocaleUpperCase("tr-TR")
      };
    }

    function upsertStudentFromExcel(rowStudent) {
      const keyName = normalize(`${rowStudent.firstName} ${rowStudent.lastName}`);
      let wasCreated = false;
      let student = state.students.find((item) => (
        item.classId === state.activeClassId &&
        rowStudent.schoolNo &&
        String(item.schoolNo || "") === String(rowStudent.schoolNo)
      ));
      if (!student) {
        student = state.students.find((item) => item.classId === state.activeClassId && normalize(fullName(item)) === keyName);
      }
      if (!student) {
        student = blankStudent();
        state.students.push(student);
        wasCreated = true;
      } else {
        wasCreated = false;
      }
      student.schoolNo = rowStudent.schoolNo || student.schoolNo || "";
      student.firstName = rowStudent.firstName || student.firstName || "";
      student.lastName = rowStudent.lastName || student.lastName || "";
      student.family = student.family || {};
      student.notes = student.notes || [];
      student.meetings = student.meetings || [];
      return { student, wasCreated };
    }

    function scoringOptionsFromInputs(subjects, pointText, wrongPenalty, maxScore = 100) {
      const subjectPoints = parseSubjectPointMap(pointText, subjects);
      return normalizeScoringOptions({
        wrongPenalty: !!wrongPenalty,
        subjectPoints,
        maxScore
      });
    }

    function normalizeScoringOptions(scoring = {}) {
      scoring = scoring || {};
      const subjectPoints = {};
      Object.entries(scoring.subjectPoints || {}).forEach(([subject, point]) => {
        const cleanSubject = cleanName(subject).toLocaleUpperCase("tr-TR");
        const cleanPoint = Number(point);
        if (cleanSubject && Number.isFinite(cleanPoint) && cleanPoint > 0) {
          subjectPoints[cleanSubject] = cleanPoint;
        }
      });
      const pointTotal = Object.values(subjectPoints).reduce((sum, item) => sum + item, 0);
      const penaltyDivisor = scoring.penaltyDivisor === 4 ? 4 : scoring.penaltyDivisor === 3 || (scoring.penaltyDivisor === undefined && scoring.wrongPenalty) ? 3 : 0;
      return {
        wrongPenalty: penaltyDivisor > 0,
        penaltyDivisor,
        subjectPoints,
        pointTotal,
        maxScore: Number.isFinite(Number(scoring.maxScore)) && Number(scoring.maxScore) > 0 ? Number(scoring.maxScore) : 100,
        mode: pointTotal > 0 ? "weighted" : "standard"
      };
    }

    function parseSubjectPointMap(value, subjects = []) {
      const text = cleanCell(value);
      if (!text) return {};
      const subjectMap = new Map(subjects.map((subject) => [normalize(canonicalExamSubject(subject)), subject]));
      const hasSubjectSyntax = /[=:]|\p{L}/u.test(text);
      const parts = (hasSubjectSyntax
        ? text.split(/[;\n]+/).flatMap((part) => part.split(/,(?=\s*\p{L})/u))
        : text.split(/[,;\n]+/)
      ).map(cleanCell).filter(Boolean);
      const onlyNumbers = parts.map(toNumberOrNull);
      if (parts.length && onlyNumbers.every(isFiniteNumber) && subjects.length) {
        return Object.fromEntries(subjects.slice(0, parts.length).map((subject, index) => [subject, onlyNumbers[index]]));
      }

      const points = {};
      parts.forEach((part) => {
        const explicit = part.match(/^(.+?)(?:=|:)\s*([0-9]+(?:[.,][0-9]+)?)$/);
        const loose = explicit ? null : part.match(/^(.+?)\s+([0-9]+(?:[.,][0-9]+)?)$/);
        const match = explicit || loose;
        if (!match) return;
        const subjectKey = normalize(canonicalExamSubject(match[1]));
        const point = toNumberOrNull(match[2]);
        if (!isFiniteNumber(point) || point <= 0) return;
        const subject = subjectMap.get(subjectKey);
        if (!subject && subjects.length) return;
        points[subject || cleanName(match[1]).toLocaleUpperCase("tr-TR")] = point;
      });
      return points;
    }

    function subjectPointText(scoring) {
      const normalized = normalizeScoringOptions(scoring);
      return Object.entries(normalized.subjectPoints)
        .map(([subject, point]) => `${subject}=${formatPointInputNumber(point)}`)
        .join("; ");
    }

    function makeResult(subjects, scoring = {}) {
      const options = normalizeScoringOptions(scoring);
      const result = {
        subjects: {},
        total: { d: 0, y: 0, b: 0, net: 0, questionCount: 0, percent: null, score: null, maxScore: options.pointTotal || options.maxScore }
      };
      let weightedScore = 0;
      Object.entries(subjects || {}).forEach(([name, item]) => {
        const d = Number(item.d) || 0;
        const y = Number(item.y) || 0;
        const b = Number(item.b) || 0;
        const questionCount = d + y + b;
        const rawNet = options.penaltyDivisor ? d - (y / options.penaltyDivisor) : d;
        const net = Math.max(0, rawNet);
        const percent = questionCount ? (net * 100) / questionCount : null;
        const rawPercent = questionCount ? (d * 100) / questionCount : null;
        const subjectPoint = subjectPointFor(options, name);
        const hasPoint = isFiniteNumber(subjectPoint) && subjectPoint > 0;
        const score = hasPoint && questionCount ? Math.max(0, Math.min(subjectPoint, (net / questionCount) * subjectPoint)) : percent;
        result.subjects[name] = {
          ...item,
          d,
          y,
          b,
          net,
          rawPercent,
          percent,
          score,
          maxScore: hasPoint ? subjectPoint : 100
        };
        result.total.d += d;
        result.total.y += y;
        result.total.b += b;
        result.total.net += net;
        result.total.questionCount += questionCount;
        if (hasPoint && isFiniteNumber(score)) weightedScore += score;
      });

      if (options.pointTotal > 0) {
        result.total.score = weightedScore;
        result.total.maxScore = options.pointTotal;
        result.total.percent = options.pointTotal ? (weightedScore * 100) / options.pointTotal : null;
      } else {
        result.total.percent = result.total.questionCount ? (result.total.net * 100) / result.total.questionCount : null;
        result.total.score = isFiniteNumber(result.total.percent) ? result.total.percent * options.maxScore / 100 : null;
        result.total.maxScore = options.maxScore;
      }
      return result;
    }

    function subjectPointFor(scoring, subject) {
      const direct = scoring.subjectPoints?.[subject];
      if (isFiniteNumber(direct)) return direct;
      const target = normalize(canonicalExamSubject(subject));
      const found = Object.entries(scoring.subjectPoints || {}).find(([key]) => normalize(canonicalExamSubject(key)) === target);
      return found ? found[1] : null;
    }

    function makeParticipantFromRow(rowStudent, index, studentId = null, scoring = {}) {
      return {
        id: `p_${index}_${normalize(`${rowStudent.schoolNo || ""} ${rowStudent.firstName} ${rowStudent.lastName}`).replace(/\s+/g, "_")}`,
        rowIndex: index,
        studentId,
        schoolNo: rowStudent.schoolNo || "",
        className: rowStudent.className || "",
        schoolName: rowStudent.schoolName || "",
        provinceName: rowStudent.provinceName || "",
        firstName: rowStudent.firstName || "",
        lastName: rowStudent.lastName || "",
        name: `${rowStudent.firstName || ""} ${rowStudent.lastName || ""}`.replace(/\s+/g, " ").trim(),
        result: makeResult(rowStudent.subjects, scoring)
      };
    }

    function makeParticipantsFromResults(results) {
      return Object.entries(results).map(([studentId, result]) => {
        const student = state.students.find((item) => item.id === studentId) || {};
        const classInfo = state.classes.find((item) => item.id === student.classId) || activeClass();
        return {
          id: studentId,
          studentId,
          schoolNo: student.schoolNo || "",
          className: classInfo?.name || "",
          schoolName: state.teacher?.schoolName || "",
          provinceName: student.provinceName || "",
          firstName: student.firstName || "",
          lastName: student.lastName || "",
          name: fullName(student),
          result
        };
      });
    }

    function scopeLabel(scope) {
      return {
        class: "Sınıf",
        school: "Okul",
        province: "İl",
        turkey: "Türkiye"
      }[scope || "class"] || "Genel";
    }

    function averageScopeLabel(scope) {
      return {
        class: "Tüm Katılımcılar Ort.",
        school: "Okul Geneli Ort.",
        province: "İl Geneli Ort.",
        turkey: "Türkiye Geneli Ort.",
        mixed: "Tüm Sınavlar Ort."
      }[scope || "class"] || "Tüm Katılımcılar Ort.";
    }

    function examScoringSummary(exam) {
      const scoring = normalizeScoringOptions(exam.scoring);
      const parts = [];
      if (scoring.penaltyDivisor) parts.push(`${scoring.penaltyDivisor}Y=1D`);
      parts.push(`${formatNumber(scoring.pointTotal || scoring.maxScore)} puanlık`);
      return parts.length ? ` · ${parts.join(" · ")}` : "";
    }

    function examCategory(exam) {
      if (Object.hasOwn(examCategories, exam?.category)) return exam.category;
      const label = normalize(exam?.type || '');
      if (/\bBILSEM\b/.test(label)) return 'bilsem';
      if (/\bBIREYSEL\b/.test(label)) return 'individual';
      if (/\b(DERS BAZLI|KAZANIM)\b/.test(label)) return 'subject';
      return !label || /\bDENEME\b/.test(label) ? 'general' : 'other';
    }

    function renderExamCategoryOptions() {
      const options = Object.entries(examCategories).map(([key, value]) => `<option value="${key}">${value}</option>`).join('');
      els.manualExamCategory.innerHTML = options;
      els.examImportCategory.innerHTML = Object.entries(examCategories).filter(([key]) => key !== 'individual')
        .map(([key, value]) => `<option value="${key}">${value}</option>`).join('');
      els.examCategoryFilter.innerHTML = '<option value="">Tüm kategoriler</option>' + options;
    }

    function manualIndividual() {
      return els.manualExamCategory.value === 'individual';
    }

    function manualOptical() {
      return els.manualEntryMode.value === 'answers';
    }

    function focusManualExam() {
      els.manualExamHeading.focus({ preventScroll: true });
      els.manualExamHeading.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function startManualExam(mode) {
      if (!canDiscardManualExam()) return;
      resetManualExam();
      els.manualEntryMode.value = mode;
      renderManualExamSelectors();
      renderManualExamEntry();
      focusManualExam();
    }

    function renderManualOpticalSteps() {
      const optical = manualOptical();
      const marking = optical && manualOpticalStage === 'students';
      els.manualExamSettings.hidden = marking;
      els.manualOpticalSteps.hidden = !optical;
      els.manualStudentField.hidden = optical && !manualIndividual();
      els.prepareManualExamBtn.hidden = optical;
      els.saveManualExamBtn.hidden = optical;
      els.manualExamHeading.textContent = optical ? 'Optik Sınav Girişi' : 'Elle Sınav Girişi';
      els.manualOpticalKeyBtn.setAttribute('aria-pressed', String(!marking));
      els.manualOpticalStudentsBtn.setAttribute('aria-pressed', String(marking));
      els.manualOpticalStudentsBtn.disabled = !editingManualExamId;
    }

    function setManualOpticalStage(stage) {
      manualOpticalStage = stage;
      if (stage === 'students' && !els.manualStudent.value) els.manualStudent.value = activeStudents()[0]?.id || '';
      renderManualExamEntry();
      focusManualExam();
    }

    function openManualOpticalStudents() {
      if (manualOpticalStage === 'students') return;
      if (saveManualExam({ keepOpen: true, keyOnly: true })) setManualOpticalStage('students');
    }

    function refreshManualScores() {
      if (manualOptical()) {
        if (els.manualAnswerEntry.querySelector('.manual-results-summary')) updateManualAnswerStatus();
      } else if (els.manualExamEntry.querySelector('.manual-results-summary')) updateManualExamTotals();
    }

    function addManualSubject() {
      const subject = canonicalExamSubject(els.manualSubjectPreset.value || els.manualSubjectPreset.selectedOptions?.[0]?.textContent);
      const subjects = parseSubjectList(els.manualSubjects.value);
      if (!subject || subjects.some(item => normalize(item) === normalize(subject))) return;
      els.manualSubjects.value = [...subjects, subject].join(', ');
      renderManualExamEntry();
      queueManualExamSave();
    }

    function changeManualExamCategory() {
      collectManualExamDraft();
      if (!editingManualExamId && els.manualExamCategory.value === 'bilsem' &&
        !Object.values(manualAnswerDraft?.keys || {}).some(key => /[^_]/.test(key)) &&
        !Object.values(manualDraft).some(row => Object.values(row).some(item => Object.values(item).some(value => value !== ''))) &&
        /^(?:Türkçe, Matematik, Hayat Bilgisi)?$/.test(els.manualSubjects.value.trim())) {
        els.manualSubjects.value = 'BİLSEM / Genel Yetenek';
      }
      renderManualExamSelectors();
      if (manualIndividual()) els.manualShowRankings.checked = false;
      renderManualExamEntry();
      queueManualExamSave();
    }

    function changeManualEntryMode() {
      collectManualExamDraft();
      manualOpticalStage = 'key';
      els.manualExamEntry.innerHTML = '';
      renderManualExamSelectors();
      renderManualExamEntry();
      queueManualExamSave();
    }

    function resetManualExam() {
      clearFormSave("exam");
      manualDraftDirty = false;
      editingManualExamId = null;
      manualDraft = {};
      manualDraftClassId = null;
      manualAnswerDraft = null;
      manualOpticalStage = 'key';
      els.manualExamEntry.innerHTML = "";
      els.manualAnswerEntry.replaceChildren();
      els.manualAnswerEntry.hidden = true;
      els.manualExamEntry.hidden = false;
      els.manualExamCategory.value = 'general';
      els.manualEntryMode.value = 'counts';
      els.manualEntryMode.disabled = false;
      els.manualPenaltyRule.value = '0';
      els.manualExamName.value = "";
      els.manualExamType.value = "Deneme";
      els.manualExamDate.value = today();
      els.manualSubjects.value = "Türkçe, Matematik, Hayat Bilgisi";
      els.manualSubjectPoints.value = "";
      els.manualMaxScore.value = "500";
      els.manualWrongPenalty.checked = false;
      els.manualShowRankings.checked = true;
      els.manualExamScope.value = "class";
      els.saveManualExamBtn.textContent = "Sınavı Kaydet";
      els.saveManualExamBtn.disabled = false;
      els.manualExamStatus.textContent = "Yeni sınav";
      const templateField = document.getElementById('manualTemplateField');
      if (templateField) templateField.hidden = false;
      renderManualOpticalSteps();
    }

    const sinavAnaliz = () => window.KemalSinavAnaliz;

    function manualSubjectHasData(subject) {
      return Object.values(manualDraft).some(row => Object.values(row?.[subject] || {}).some(value => String(value ?? '').trim() !== '')) ||
        Object.values(manualAnswerDraft?.answers || {}).some(row => /[^_]/.test(row?.[subject] || '')) ||
        /[^_]/.test(manualAnswerDraft?.keys?.[subject] || '');
    }

    function manualHasEnteredData() {
      collectManualExamDraft();
      return Object.values(manualDraft).some(row => Object.values(row || {}).some(item => Object.values(item || {}).some(value => String(value ?? '').trim() !== ''))) ||
        Object.values(manualAnswerDraft?.answers || {}).some(row => Object.values(row || {}).some(value => /[^_]/.test(value || '')));
    }

    function migrateManualSubject(from, to) {
      Object.values(manualDraft).forEach(row => {
        if (!row || !Object.hasOwn(row, from)) return;
        if (!Object.hasOwn(row, to)) row[to] = row[from];
        delete row[from];
      });
      if (!manualAnswerDraft) return;
      [manualAnswerDraft.keys, manualAnswerDraft.topics, ...Object.values(manualAnswerDraft.answers || {})].forEach(map => {
        if (!map || !Object.hasOwn(map, from)) return;
        if (!Object.hasOwn(map, to)) map[to] = map[from];
        delete map[from];
      });
      if (manualAnswerDraft.activeSubject === from) manualAnswerDraft.activeSubject = to;
    }

    // "MAT", "Türkçe dersi" gibi yazımları Excel'den gelen standart ders adlarına çevirir; kayıtlı veriye dokunmaz.
    function canonicalizeManualSubjects() {
      collectManualExamDraft();
      const subjects = parseSubjectList(els.manualSubjects.value);
      const renamed = [];
      const next = subjects.map(subject => {
        const canon = canonicalExamSubject(subject, true);
        if (!canon || canon === subject || subjects.includes(canon)) return subject;
        if (editingManualExamId && manualSubjectHasData(subject)) return subject;
        migrateManualSubject(subject, canon);
        renamed.push(`${subject} → ${canon}`);
        return canon;
      });
      if (!renamed.length) return;
      els.manualSubjects.value = next.join(', ');
      renderManualExamEntry();
      queueManualExamSave();
      toast('Ders adları standart adlara çevrildi: ' + renamed.join(', '));
    }

    function renderManualTemplateOptions() {
      const select = document.getElementById('manualExamTemplate');
      if (!select || !sinavAnaliz()) return;
      const field = document.getElementById('manualTemplateField');
      if (field) field.hidden = !!editingManualExamId;
      const recent = activeExams().filter(exam => (exam.subjects || []).length).slice(0, 6);
      select.innerHTML = '<option value="">Şablon seçin (isteğe bağlı)</option>' +
        (recent.length ? `<optgroup label="Bu sınıfın son sınavları">${recent.map(exam => `<option value="exam:${escapeHtml(exam.id)}">${escapeHtml(exam.name)} · ${formatDate(exam.date)}</option>`).join('')}</optgroup>` : '') +
        `<optgroup label="Hazır şablonlar">${sinavAnaliz().TEMPLATES.map(item => `<option value="tpl:${escapeHtml(item.id)}">${escapeHtml(item.label)}</option>`).join('')}</optgroup>`;
    }

    // Şablon yalnızca ayarları doldurur (dersler, puanlama, soru sayıları, konular); öğrenci sonuçlarına dokunmaz.
    function applyManualTemplate(value) {
      const select = document.getElementById('manualExamTemplate');
      if (!value || editingManualExamId) { if (select) select.value = ''; return; }
      let template = null;
      if (value.startsWith('exam:')) {
        const exam = activeExams().find(item => item.id === value.slice(5));
        if (exam) {
          const scoring = normalizeScoringOptions(exam.scoring);
          template = { type: exam.type, category: examCategory(exam) === 'individual' ? 'general' : examCategory(exam), subjects: exam.subjects || [],
            penalty: scoring.penaltyDivisor, maxScore: scoring.maxScore, points: subjectPointText(exam.scoring), scope: exam.scope, showRankings: exam.showRankings,
            counts: exam.answerSheet ? Object.fromEntries(Object.entries(exam.answerSheet.keys || {}).map(([subject, key]) => [subject, key.length])) : null,
            choices: exam.answerSheet?.choices, topics: exam.answerSheet?.topics || null };
        }
      } else template = sinavAnaliz()?.TEMPLATES.find(item => 'tpl:' + item.id === value) || null;
      if (select) select.value = '';
      if (!template) return;
      if (manualHasEnteredData() && !confirm('Şablon dersleri ve puanlama ayarlarını değiştirir. Aynı adlı derslerdeki girilmiş sonuçlar korunur. Devam edilsin mi?')) return;
      els.manualExamType.value = template.type || 'Deneme';
      if (template.category && Object.hasOwn(examCategories, template.category)) els.manualExamCategory.value = template.category;
      if (template.subjects.length) els.manualSubjects.value = template.subjects.join(', ');
      els.manualSubjectPoints.value = template.points || '';
      els.manualMaxScore.value = template.maxScore || 500;
      els.manualPenaltyRule.value = String(template.penalty || 0);
      els.manualWrongPenalty.checked = template.penalty === 3;
      if (template.scope) els.manualExamScope.value = template.scope;
      if (typeof template.showRankings === 'boolean') els.manualShowRankings.checked = template.showRankings;
      if (template.counts && manualOptical()) {
        const subjects = parseSubjectList(els.manualSubjects.value);
        const draft = syncManualAnswerDraft(subjects);
        if ([3, 4, 5].includes(template.choices) && !Object.values(draft.answers || {}).some(row => Object.values(row || {}).some(v => /[^_]/.test(v || '')))) draft.choices = template.choices;
        subjects.forEach(subject => {
          const count = template.counts[subject];
          if (Number.isInteger(count) && count > 0 && count <= 100 && !/[^_]/.test(draft.keys[subject] || '')) draft.keys[subject] = '_'.repeat(count);
          const topics = template.topics?.[subject];
          if (Array.isArray(topics) && topics.length === draft.keys[subject].length && !draft.topics?.[subject]) (draft.topics ||= {})[subject] = topics.slice();
        });
      }
      changeManualExamCategory();
      toast('Şablon uygulandı. Sınav adını ve tarihini kontrol edin.');
      els.manualExamName.focus();
    }

    function canDiscardManualExam() {
      return !manualDraftDirty || flushFormSave("exam") && !manualDraftDirty ||
        confirm('Tamamlanmamış sınav değişiklikleri var. Bu değişiklikler bırakılıp devam edilsin mi?');
    }

    function queueManualExamSave() {
      manualDraftDirty = true;
      try { agendaStorage.setItem(`${STORE_KEY}.dirty`, '1'); } catch {}
      if (manualOptical()) {
        clearFormSave('exam');
        els.manualExamStatus.textContent = 'Kaydedilmemiş değişiklikler';
        return;
      }
      queueFormSave("exam", () => saveManualExam({ automatic: true }));
    }

    function renderManualExamSelectors() {
      if (manualDraftClassId && manualDraftClassId !== state.activeClassId) resetManualExam();
      renderManualTemplateOptions();
      const current = els.manualStudent.value;
      els.manualClass.innerHTML = state.classes.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(classLabel(item))}</option>`).join("");
      els.manualClass.value = state.activeClassId;
      const single = manualIndividual() || manualOptical();
      const target = manualIndividual() && manualOptical() ? activeExams().find(exam => exam.id === editingManualExamId)?.targetStudentId : '';
      const roster = activeStudents().filter(student => !target || student.id === target);
      els.manualStudent.innerHTML = (single ? '<option value="">Öğrenci seçin</option>' : '<option value="__all__">Tüm sınıf</option>') + roster.map(student =>
        `<option value="${escapeHtml(student.id)}">${escapeHtml(fullName(student))}</option>`).join("");
      if (roster.some(student => student.id === (target || current))) els.manualStudent.value = target || current;
      els.manualStudent.disabled = !!target;
      els.manualExamScope.disabled = manualIndividual();
      els.manualShowRankings.disabled = manualIndividual();
    }

    function collectManualExamDraft() {
      if (manualDraftClassId !== state.activeClassId) return;
      els.manualExamEntry.querySelectorAll('[data-manual-student] input[data-kind]').forEach(input => {
        const id = input.closest('[data-manual-student]').dataset.manualStudent;
        manualDraft[id] = manualDraft[id] || {};
        const subject = input.dataset.subject;
        manualDraft[id][subject] = manualDraft[id][subject] || {};
        manualDraft[id][subject][input.dataset.kind] = input.value;
      });
    }

    function manualExamScoring(subjects) {
      const points = parseSubjectPointMap(els.manualSubjectPoints.value, subjects);
      const hasPoints = Object.keys(points).length > 0;
      if (els.manualSubjectPoints.value.trim() && (!hasPoints || subjects.some(subject => !points[subject]))) {
        throw new Error("Ders puanlarını her ders için pozitif sayı olarak girin ya da tümünü boş bırakın.");
      }
      const maxScore = Number(els.manualMaxScore.value || 500);
      if (!hasPoints && (!Number.isFinite(maxScore) || maxScore <= 0)) throw new Error("Toplam puan sıfırdan büyük olmalı.");
      return normalizeScoringOptions({ subjectPoints: points, maxScore,
        penaltyDivisor: Number(els.manualPenaltyRule.value) || (els.manualWrongPenalty.checked ? 3 : 0) });
    }

    function manualExamResults(subjects, scoring) {
      const results = {};
      activeStudents().forEach(student => {
        const subjectResults = {};
        subjects.forEach(subject => {
          const values = manualDraft[student.id]?.[subject] || {};
          const counts = {};
          for (const kind of ['d', 'y', 'b']) {
            const raw = String(values[kind] ?? '').trim();
            const count = raw === '' ? 0 : Number(raw);
            if (!Number.isSafeInteger(count) || count < 0) throw new Error(`${fullName(student)} / ${subject}: doğru, yanlış ve boş sayıları negatif olmayan tam sayı olmalı.`);
            counts[kind] = count;
          }
          if (counts.d + counts.y + counts.b > 0) subjectResults[subject] = counts;
        });
        if (Object.keys(subjectResults).length) results[student.id] = makeResult(subjectResults, scoring);
      });
      return results;
    }

    function syncManualAnswerDraft(subjects) {
      manualAnswerDraft ||= { choices: 4, keys: {}, answers: {} };
      for (const subject of subjects) {
        if (!Object.hasOwn(manualAnswerDraft.keys, subject)) manualAnswerDraft.keys[subject] = '_'.repeat(subject.includes('BİLSEM') ? 20 : 10);
      }
      return manualAnswerDraft;
    }

    function evaluateManualAnswers(subjects, scoring, draft = syncManualAnswerDraft(subjects)) {
      if (subjects.length > 20) throw new Error('En fazla 20 ders ekleyin.');
      const choices = draft.choices === 3 ? 'ABC' : draft.choices === 5 ? 'ABCDE' : 'ABCD';
      const keys = Object.fromEntries(subjects.map(subject => {
        const key = draft.keys[subject];
        if (typeof key !== 'string' || !key.length || key.length > 100 || ![...key].every(letter => choices.includes(letter))) {
          throw new Error(subject + ': Cevap anahtarındaki tüm soruları işaretleyin.');
        }
        return [subject, key];
      }));
      const results = {};
      const answers = {};
      for (const student of activeStudents()) {
        const row = draft.answers[student.id] || {};
        const counts = {};
        const marked = {};
        for (const subject of subjects) {
          const value = row[subject];
          if (!value || /^_+$/.test(value)) continue;
          if (typeof value !== 'string' || value.length !== keys[subject].length || ![...value].every(letter => letter === '-' || choices.includes(letter))) {
            throw new Error(fullName(student) + ' / ' + subject + ': İşaretlenmemiş soruları tamamlayın veya boş olarak işaretleyin.');
          }
          const tally = { d: 0, y: 0, b: 0 };
          [...value].forEach((letter, index) => tally[letter === '-' ? 'b' : letter === keys[subject][index] ? 'd' : 'y']++);
          counts[subject] = tally;
          marked[subject] = value;
        }
        if (Object.keys(counts).length) {
          results[student.id] = makeResult(counts, scoring);
          answers[student.id] = marked;
        }
      }
      // Kazanım/konu isteğe bağlıdır: hiç girilmezse answerSheet'e eklenmez ve sınav eskisi gibi değerlendirilir.
      const topics = window.KemalSinavAnaliz?.normalizeTopics(draft.topics, keys) || null;
      return { results, answerSheet: { choices: choices.length, keys, answers, ...(topics ? { topics } : {}) } };
    }

    function opticalStudentProgress(subjects, row, keys, choices) {
      const allowed = 'ABCDE'.slice(0, choices) + '-';
      return subjects.map(subject => {
        const total = keys[subject].length;
        const marked = [...(row?.[subject] || '')].slice(0, total).filter(letter => allowed.includes(letter)).length;
        return { subject, total, marked };
      });
    }

    function manualOpticalRoster() {
      return activeStudents().filter(student => !manualIndividual() || student.id === els.manualStudent.value);
    }

    function opticalStudentHasChanges(id, persisted) {
      const previous = persisted?.[id] || {};
      const next = manualAnswerDraft.answers[id] || {};
      return [...new Set([...Object.keys(previous), ...Object.keys(next)])].some(subject =>
        (previous[subject] || '').replace(/_+$/, '') !== (next[subject] || '').replace(/_+$/, ''));
    }

    function renderManualAnswerEntry() {
      const subjects = parseSubjectList(els.manualSubjects.value).slice(0, 20);
      const draft = syncManualAnswerDraft(subjects);
      const student = activeStudents().find(item => item.id === els.manualStudent.value);
      const subject = subjects.includes(draft.activeSubject) ? draft.activeSubject : subjects[0];
      draft.activeSubject = subject;
      const wrap = els.manualAnswerEntry;
      if (!subject) {
        wrap.innerHTML = '<div class="empty">Cevap anahtarı için en az bir ders ekleyin.</div>';
        els.saveManualExamBtn.disabled = true;
        return;
      }
      const key = draft.keys[subject];
      const answer = student && draft.answers[student.id]?.[subject] || '_'.repeat(key.length);
      const marking = manualOpticalStage === 'students';
      const controls = `<div class="manual-answer-controls">
        <label>Ders<select data-manual-answer-subject>${subjects.map(name => `<option value="${escapeHtml(name)}" ${name === subject ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')}</select></label>
        <label>Soru sayısı<input data-manual-answer-count type="number" min="1" max="100" step="1" value="${key.length}"></label>
        <label>Şık sayısı<select data-manual-choice-count>${[3,4,5].map(count => `<option value="${count}" ${draft.choices === count ? 'selected' : ''}>${count}</option>`).join('')}</select></label>
      </div>`;
      const roster = manualOpticalRoster();
      const index = roster.indexOf(student);
      const exam = state.exams.find(item => item.id === editingManualExamId);
      const status = '<p class="manual-results-summary" role="status"></p>';
      if (!marking) {
        wrap.innerHTML = `<div class="optical-key-heading"><h4>Cevap Anahtarı</h4><span data-optical-key-progress></span></div>
          ${controls}${manualQuestionGrid('key', key, draft.choices, subject)}
          ${opticalTopicEditor(subject, key.length, draft)}
          ${status}<button class="primary-btn" type="button" data-save-optical-key>Cevap Anahtarını Kaydet ve Optiği Aç</button>`;
      } else {
        const saved = exam?.answerSheet?.answers || {};
        const savedCount = roster.filter(item => Object.hasOwn(saved, item.id)).length;
        const progress = opticalStudentProgress(subjects, draft.answers[student?.id], draft.keys, draft.choices);
        wrap.innerHTML = `<div class="optical-workspace"><div class="optical-roster">
          <div class="optical-roster-head"><h4>Öğrenciler</h4><span>${savedCount} / ${roster.length} kayıtlı</span></div>
          <div class="optical-roster-list">${roster.map(item => {
            const savedStatus = opticalStudentHasChanges(item.id, saved) ? 'Taslak' : Object.hasOwn(saved, item.id) ? 'Kaydedildi' : 'Bekliyor';
            return `<button class="optical-roster-button" type="button" data-optical-student="${escapeHtml(item.id)}" aria-pressed="${student === item}"><span><strong>${escapeHtml(fullName(item))}</strong><small>${item.schoolNo ? 'No: ' + escapeHtml(item.schoolNo) : ''}</small></span><small class="optical-roster-status" data-optical-status="${escapeHtml(item.id)}">${savedStatus}</small></button>`;
          }).join('') || '<p class="empty">Bu sınıfta henüz öğrenci yok.</p>'}</div></div>
          <div class="optical-sheet">
            <div class="manual-answer-student"><h4 tabindex="-1" data-optical-sheet-heading>${student ? escapeHtml(fullName(student)) : 'Öğrenci Optiği'}</h4>
              ${student ? `<span>${index + 1} / ${roster.length}</span>` : ''}</div>
            ${student ? `<div class="optical-subject-tabs" role="group" aria-label="Ders seçimi">${progress.map(item => `<button class="ghost-btn" type="button" data-optical-subject="${escapeHtml(item.subject)}" aria-pressed="${item.subject === subject}">${escapeHtml(item.subject)} <small data-optical-subject-progress>${item.marked}/${item.total}</small></button>`).join('')}</div>
              ${manualQuestionGrid('student', answer, draft.choices, subject)}${status}
              <div class="actions optical-student-actions">
                <button class="primary-btn" type="button" data-save-manual-answers>Öğrenci Sonucunu Kaydet</button>
                ${index >= 0 && index < roster.length - 1 ? '<button class="ghost-btn" type="button" data-save-next-optical>Kaydet ve Sonraki Öğrenci</button>' : ''}
                ${Object.hasOwn(saved, student.id) ? '<button class="ghost-btn" type="button" data-remove-optical-result>Sonucu kaldır</button>' : ''}
              </div>` : '<p class="manual-answer-empty">Optiği açmak için bir öğrenci seçin.</p>'}
          </div></div>`;
      }
      wrap.onchange = event => {
        if (event.target.matches('[data-topic-lines]')) {
          const list = window.KemalSinavAnaliz?.parseTopicLines(event.target.value, key.length) || [];
          if (list.some(Boolean)) (draft.topics ||= {})[subject] = list;
          else if (draft.topics) delete draft.topics[subject];
          queueManualExamSave();
          renderManualAnswerEntry();
          return;
        }
        if (event.target.matches('[data-manual-answer-subject]')) draft.activeSubject = event.target.value;
        else if (event.target.matches('[data-manual-answer-count], [data-manual-choice-count]')) {
          const count = Number(wrap.querySelector('[data-manual-answer-count]').value);
          const choices = Number(wrap.querySelector('[data-manual-choice-count]').value);
          const hasAnswers = Object.values(draft.answers).some(row => Object.entries(row).some(([name, value]) => (choices !== draft.choices || name === subject) && /[^_]/.test(value)));
          if (!Number.isInteger(count) || count < 1 || count > 100 || hasAnswers) {
            event.target.value = event.target.matches('[data-manual-answer-count]') ? key.length : draft.choices;
            toast(hasAnswers ? 'Soru veya şık sayısını değiştirmeden önce ilgili öğrenci cevaplarını temizleyin.' : 'Soru sayısı 1 ile 100 arasında olmalı.');
            return;
          }
          draft.choices = choices;
          const allowed = 'ABCDE'.slice(0, choices);
          for (const name of subjects) draft.keys[name] = [...draft.keys[name]].map(letter => allowed.includes(letter) ? letter : '_').join('');
          draft.keys[subject] = draft.keys[subject].slice(0, count).padEnd(count, '_');
          if (Array.isArray(draft.topics?.[subject])) draft.topics[subject] = Array.from({ length: count }, (_, i) => draft.topics[subject][i] || '');
          queueManualExamSave();
        } else return;
        renderManualAnswerEntry();
      };
      wrap.onclick = event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.hasAttribute('data-save-optical-key')) {
          openManualOpticalStudents();
          return;
        }
        if (button.hasAttribute('data-topic-clear')) {
          if (draft.topics) delete draft.topics[subject];
          queueManualExamSave();
          renderManualAnswerEntry();
          return;
        }
        if (button.hasAttribute('data-optical-student')) {
          openManualStudentSheet(button.dataset.opticalStudent);
          return;
        }
        if (button.hasAttribute('data-optical-subject')) {
          draft.activeSubject = button.dataset.opticalSubject;
          renderManualAnswerEntry();
          wrap.querySelector('[data-optical-subject][aria-pressed="true"]')?.focus({ preventScroll: true });
          return;
        }
        if (student && button.matches('[data-save-manual-answers], [data-save-next-optical], [data-remove-optical-result]')) {
          const remove = button.hasAttribute('data-remove-optical-result');
          if (remove && !confirm('Bu öğrencinin kayıtlı sonucu kaldırılsın mı?')) return;
          if (!saveManualExam({ keepOpen: true, studentOnly: student.id, remove })) return;
          if (button.hasAttribute('data-save-next-optical') && roster[index + 1]) openManualStudentSheet(roster[index + 1].id);
          else renderManualAnswerEntry();
          toast(remove ? 'Öğrenci sonucu kaldırıldı.' : 'Öğrenci sonucu kaydedildi.');
          return;
        }
        const group = button.closest('[data-answer-grid]');
        if (!group) return;
        const isKey = group.dataset.answerGrid === 'key';
        if (!isKey && !student) return;
        const row = isKey ? draft.keys : (draft.answers[student.id] ||= {});
        if (button.hasAttribute('data-answer-quick')) {
          const raw = group.querySelector('input').value.toUpperCase().replace(/[\s,;]+/g, '');
          const allowed = 'ABCDE'.slice(0, draft.choices) + (isKey ? '' : '-');
          if (raw.length !== key.length || [...raw].some(letter => !allowed.includes(letter))) {
            toast(`Tam ${key.length} geçerli işaret girin.`);
            return;
          }
          row[subject] = raw;
        } else if (button.hasAttribute('data-answer-clear')) {
          if (!isKey && /[^_]/.test(row[subject] || '') && !confirm('Bu dersteki öğrenci cevapları temizlensin mi?')) return;
          row[subject] = '_'.repeat(key.length);
        }
        else if (button.hasAttribute('data-answer-blanks')) row[subject] = (row[subject] || '_'.repeat(key.length)).replaceAll('_', '-');
        else if (button.hasAttribute('data-answer-choice')) {
          const line = button.closest('[data-question]');
          const position = Number(line.dataset.question);
          const value = button.dataset.answerChoice;
          const current = (row[subject] || '_'.repeat(key.length)).padEnd(key.length, '_');
          const selected = current[position] === value ? '_' : value;
          row[subject] = current.slice(0, position) + selected + current.slice(position + 1);
          line.querySelectorAll('[data-answer-choice]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.answerChoice === selected)));
          queueManualExamSave();
          updateManualAnswerStatus();
          return;
        } else return;
        queueManualExamSave();
        renderManualAnswerEntry();
      };
      updateManualAnswerStatus();
    }

    function opticalTopicEditor(subject, count, draft) {
      const analysis = window.KemalSinavAnaliz;
      if (!analysis) return '';
      const list = analysis.normalizeTopicList(draft.topics?.[subject], count);
      const filled = list ? list.filter(Boolean).length : 0;
      return `<details class="optical-topics"${filled ? ' open' : ''}><summary>Kazanım / konu ekle <small>İsteğe bağlı · ${filled} / ${count} soruda</small></summary>
        <p class="optical-topics-hint">Boş bırakabilirsiniz; kazanım girilmezse sınav her zamanki gibi değerlendirilir. Girdiğiniz konular soru analizinde, sınıfın konu tablosunda ve öğrenci karnesindeki konu yorumlarında kullanılır.</p>
        <label class="optical-topics-input">${escapeHtml(subject)} için konular<textarea data-topic-lines rows="4" spellcheck="false" placeholder="Her satıra bir soru ya da soru aralığı yazın:&#10;1-4: Doğal sayılar&#10;5-7: Kesirler&#10;8: Ölçme">${escapeHtml(analysis.topicLinesText(list || []))}</textarea></label>
        ${list ? `<div class="optical-topic-preview" aria-label="Soru konuları">${list.map((topic, i) => `<span${topic ? '' : ' class="empty"'}><b>${i + 1}</b>${escapeHtml(topic || 'Konu yok')}</span>`).join('')}</div>
        <button class="ghost-btn" type="button" data-topic-clear>Bu dersin konularını temizle</button>` : ''}
      </details>`;
    }

    function openManualStudentSheet(id) {
      if (!manualOpticalRoster().some(student => student.id === id)) return;
      els.manualStudent.value = id;
      const subjects = parseSubjectList(els.manualSubjects.value);
      const draft = syncManualAnswerDraft(subjects);
      draft.activeSubject = opticalStudentProgress(subjects, draft.answers[id], draft.keys, draft.choices)
        .find(item => item.marked < item.total)?.subject || subjects[0];
      renderManualAnswerEntry();
      const heading = els.manualAnswerEntry.querySelector('[data-optical-sheet-heading]');
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function manualQuestionGrid(kind, value, choiceCount, title) {
      const isKey = kind === 'key';
      const choices = [...'ABCDE'.slice(0, choiceCount), ...(isKey ? [] : ['-'])];
      const count = [...value].filter(letter => letter !== '_').length;
      return `<section class="manual-question-section" data-answer-grid="${kind}"><h4>${escapeHtml(title)}</h4>
        <div class="manual-answer-quick"><input maxlength="280" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="${isKey ? 'Cevap anahtarı' : 'Öğrenci cevapları'} hızlı giriş" placeholder="${isKey ? 'Örn. ABCDAB' : 'Örn. AB-DAB (boş: -)'}">
        <button class="ghost-btn" type="button" data-answer-quick>Uygula</button><button class="ghost-btn" type="button" data-answer-clear>Temizle</button>
        ${isKey ? '' : '<button class="ghost-btn" type="button" data-answer-blanks>Kalanları boş bırak</button>'}</div>
        <small data-answer-progress>${count} / ${value.length} işaretli</small>
        <div class="manual-question-grid">${[...value].map((letter, index) => `<div class="manual-question" style="--bubble-count:${choices.length}" role="group" aria-label="${index + 1}. soru" data-question="${index}">
          <span>${index + 1}.</span>${choices.map(choice => `<button type="button" data-answer-choice="${choice}" aria-pressed="${letter === choice}"${choice === '-' ? ' aria-label="Boş"' : ''}>${choice === '-' ? '–' : choice}</button>`).join('')}</div>`).join('')}</div>
        </section>`;
    }

    function updateManualAnswerStatus() {
      const wrap = els.manualAnswerEntry;
      const draft = manualAnswerDraft;
      const subject = draft.activeSubject;
      const count = draft.keys[subject].length;
      const studentId = els.manualStudent.value;
      const row = draft.answers[studentId] || {};
      const marking = manualOpticalStage === 'students';
      const keyButton = wrap.querySelector('[data-save-optical-key]');
      const summary = wrap.querySelector('.manual-results-summary');
      const indicator = wrap.querySelector('[data-answer-progress]');
      if (indicator) indicator.textContent = `${[...(marking ? row[subject] || '' : draft.keys[subject])].filter(letter => letter !== '_').length} / ${count} işaretli`;
      if (!summary) return;
      const allSubjects = parseSubjectList(els.manualSubjects.value);
      const subjects = allSubjects.slice(0, 20);
      const progress = opticalStudentProgress(subjects, row, draft.keys, draft.choices);
      if (!marking) {
        const ready = subjects.filter(name => !draft.keys[name].includes('_')).length;
        wrap.querySelector('[data-optical-key-progress]').textContent = `${ready} / ${subjects.length} ders hazır`;
      } else {
        wrap.querySelectorAll('[data-optical-subject-progress]').forEach((item, index) => {
          item.textContent = `${progress[index].marked}/${progress[index].total}`;
        });
        const persisted = state.exams.find(exam => exam.id === editingManualExamId)?.answerSheet?.answers || {};
        const activeStatus = wrap.querySelector('[data-optical-student][aria-pressed="true"] [data-optical-status]');
        if (activeStatus) activeStatus.textContent = opticalStudentHasChanges(studentId, persisted) ? 'Taslak' : Object.hasOwn(persisted, studentId) ? 'Kaydedildi' : 'Bekliyor';
      }
      try {
        if (allSubjects.length > subjects.length) throw new Error('En fazla 20 ders ekleyin.');
        if (manualIndividual() && !manualOpticalRoster().length) throw new Error('Bireysel deneme için bir öğrenci seçin.');
        const incomplete = marking && progress.find(item => item.marked !== item.total);
        if (incomplete) throw new Error(`${incomplete.subject}: ${incomplete.total - incomplete.marked} soru henüz işaretlenmedi.`);
        const { results } = evaluateManualAnswers(subjects, manualExamScoring(subjects), { ...draft, answers: marking ? { [studentId]: row } : {} });
        const item = results[studentId]?.total;
        summary.textContent = item ? `${item.d} doğru · ${item.y} yanlış · ${item.b} boş · ${formatNet(item.net)} net · ${formatPercent(item.percent)} başarı` :
          'Cevap anahtarı hazır.';
        els.saveManualExamBtn.disabled = false;
      } catch (error) {
        summary.textContent = error.message;
        els.saveManualExamBtn.disabled = true;
      }
      if (keyButton) keyButton.disabled = els.saveManualExamBtn.disabled;
      wrap.querySelectorAll('[data-save-manual-answers], [data-save-next-optical]').forEach(button => {
        button.disabled = els.saveManualExamBtn.disabled;
      });
    }

    function renderManualExamEntry() {
      collectManualExamDraft();
      manualDraftClassId = state.activeClassId;
      renderManualOpticalSteps();
      els.manualAnswerEntry.hidden = !manualOptical();
      els.manualExamEntry.hidden = manualOptical();
      if (manualOptical()) {
        els.manualExamEntry.replaceChildren();
        renderManualAnswerEntry();
        return;
      }
      const students = activeStudents().filter(student => els.manualStudent.value === '__all__' || student.id === els.manualStudent.value);
      const subjects = parseSubjectList(els.manualSubjects.value);
      if (!students.length || !subjects.length) {
        els.saveManualExamBtn.disabled = true;
        els.manualExamEntry.innerHTML = `<div class="empty">Önce sınıf, öğrenci ve en az bir ders seçin.</div>`;
        return;
      }
      const subjectHeaders = subjects.map(subject => `<th colspan="5">${escapeHtml(subject)}</th>`).join('');
      const metricHeaders = subjects.map(() => `<th>Doğru</th><th>Yanlış</th><th>Boş</th><th>Net</th><th>%</th>`).join('');
      const counts = [['d', 'Doğru'], ['y', 'Yanlış'], ['b', 'Boş']];
      const countInput = (student, subject, kind, label) => `<input inputmode="numeric" min="0" step="1" type="number" data-subject="${escapeHtml(subject)}" data-kind="${kind}" value="${escapeHtml(String(manualDraft[student.id]?.[subject]?.[kind] ?? ''))}" aria-label="${escapeHtml(fullName(student) + ' ' + subject + ' ' + label)}">`;
      const rows = students.map(student => `
        <tr data-manual-student="${escapeHtml(student.id)}">
          <th scope="row"><strong>${escapeHtml(fullName(student))}</strong><br><small>${escapeHtml(student.schoolNo || '-')}</small></th>
          ${subjects.map(subject => `
            ${counts.map(([kind, label]) => `<td>${countInput(student, subject, kind, label)}</td>`).join('')}
            <td data-net="${escapeHtml(subject)}">-</td><td data-percent="${escapeHtml(subject)}">-</td>`).join('')}
          <td data-total="d">-</td><td data-total="y">-</td><td data-total="b">-</td><td data-total="net">-</td><td data-total="percent">-</td><td data-total="score">-</td><td data-total="rank">-</td>
          <td><button type="button" class="danger-btn" data-clear-result="${escapeHtml(student.id)}">Sonucu kaldır</button></td>
        </tr>`).join('');
      const single = students[0];
      els.manualExamEntry.innerHTML = (students.length === 1 && els.manualStudent.value !== '__all__' ? `
        <section class="manual-single-result" data-manual-student="${escapeHtml(single.id)}">
          <div class="manual-answer-student"><h4>${escapeHtml(fullName(single))}</h4><button type="button" class="ghost-btn" data-clear-result="${escapeHtml(single.id)}">Sonucu kaldır</button></div>
          <div class="manual-single-subjects">${subjects.map(subject => `<section class="manual-question-section"><h4>${escapeHtml(subject)}</h4>
            <div class="manual-count-fields">${counts.map(([kind, label]) => `<label>${label}${countInput(single, subject, kind, label)}</label>`).join('')}</div>
            <p>Net: <strong data-net="${escapeHtml(subject)}">–</strong> · Başarı: <strong data-percent="${escapeHtml(subject)}">–</strong></p>
          </section>`).join('')}</div>
          <p>Toplam net: <strong data-total="net">–</strong> · Başarı: <strong data-total="percent">–</strong> · Puan: <strong data-total="score">–</strong></p>
        </section>` : `<div class="table-wrap manual-results-wrap" tabindex="0" aria-label="Sınav sonuç giriş tablosu"><table class="manual-results-table"><thead>
        <tr><th rowspan="2">Öğrenci</th>${subjectHeaders}<th colspan="7">Toplam</th><th rowspan="2">İşlem</th></tr>
        <tr>${metricHeaders}<th>Doğru</th><th>Yanlış</th><th>Boş</th><th>Net</th><th>%</th><th>Puan</th><th>Sınıf sırası</th></tr>
        </thead><tbody>${rows}</tbody></table></div>`) + '<div class="manual-results-summary" role="status"></div>';
      els.manualExamEntry.querySelectorAll('input').forEach(input => input.addEventListener('input', () => {
        queueManualExamSave();
        updateManualExamTotals();
      }));
      els.manualExamEntry.querySelectorAll('[data-clear-result]').forEach(button => button.addEventListener('click', () => {
        if (!confirm('Bu öğrencinin sınav sonucu kaldırılsın mı?')) return;
        button.closest('[data-manual-student]').querySelectorAll('input').forEach(input => { input.value = ''; });
        queueManualExamSave();
        updateManualExamTotals();
      }));
      updateManualExamTotals();
    }

    function updateManualExamTotals() {
      collectManualExamDraft();
      const summary = els.manualExamEntry.querySelector('.manual-results-summary');
      try {
        const subjects = parseSubjectList(els.manualSubjects.value);
        const scoring = manualExamScoring(subjects);
        const results = manualExamResults(subjects, scoring);
        const scores = Object.values(results).map(result => result.total.score);
        els.manualExamEntry.querySelectorAll('[data-manual-student]').forEach(row => {
          const result = results[row.dataset.manualStudent];
          subjects.forEach(subject => {
            row.querySelector(`[data-net="${cssEscape(subject)}"]`).textContent = formatNet(result?.subjects[subject]?.net);
            row.querySelector(`[data-percent="${cssEscape(subject)}"]`).textContent = formatPercent(result?.subjects[subject]?.percent);
          });
          ['d', 'y', 'b', 'net', 'percent', 'score', 'rank'].forEach(kind => {
            const value = result?.total[kind];
            const cell = row.querySelector(`[data-total="${kind}"]`);
            if (!cell) return;
            cell.textContent = kind === 'rank'
              ? (result ? `${rankInScores(scores.map(score => ({score})), result.total.score)} / ${scores.length}` : '-')
              : kind === 'score' ? (result ? formatScore(value, result.total.maxScore) : '-')
                : kind === 'percent' ? formatPercent(value) : kind === 'net' ? formatNet(value) : formatNumber(value);
          });
        });
        const checks = manualEntryChecks(results, subjects, scoring);
        if (summary) summary.textContent = `${Object.keys(results).length} öğrenci · ${formatNumber(scoring.pointTotal || scoring.maxScore)} puan üzerinden · ${scoring.penaltyDivisor ? scoring.penaltyDivisor + ' yanlış 1 doğruyu götürür' : 'Kesinti yok'}${checks.length ? ' · Kontrol edin: ' + checks.join(' · ') : ''}`;
        els.saveManualExamBtn.disabled = false;
      } catch (error) {
        if (summary) summary.textContent = error.message;
        els.manualExamEntry.querySelectorAll('[data-net], [data-percent], [data-total]').forEach(cell => { cell.textContent = '-'; });
        els.saveManualExamBtn.disabled = true;
      }
    }

    // Girişi engellemeden uyarır: bir derste soru sayısı (D+Y+B) diğer öğrencilerden farklı olan satırlar ve puanlı sınavda boş dersler.
    function manualEntryChecks(results, subjects, scoring) {
      const analysis = sinavAnaliz();
      els.manualExamEntry.querySelectorAll('.count-mismatch').forEach(input => { input.classList.remove('count-mismatch'); input.removeAttribute('title'); });
      if (!analysis) return [];
      const rows = Object.entries(results).flatMap(([id, result]) => Object.entries(result.subjects || {}).map(([subject, item]) => ({ id, subject, d: item.d, y: item.y, b: item.b })));
      const notes = analysis.countConsistency(rows).map(issue => {
        issue.outliers.forEach(outlier => {
          els.manualExamEntry.querySelectorAll(`[data-manual-student="${cssEscape(outlier.id)}"] input[data-subject="${cssEscape(issue.subject)}"]`).forEach(input => {
            input.classList.add('count-mismatch');
            input.title = `Bu derste öğrencilerin çoğunda ${issue.expected} soru var; bu satırda ${outlier.total}.`;
          });
        });
        return `${issue.subject} dersinde ${issue.outliers.length} öğrencinin soru toplamı ${issue.expected} değil`;
      });
      if (scoring.pointTotal) {
        const missing = analysis.missingSubjects(Object.fromEntries(Object.entries(results).map(([id, result]) => [id, result.subjects])), subjects);
        if (missing.length) notes.push(`${missing.length} öğrencinin bazı dersleri boş; puanlı sınavda boş ders 0 puan sayılır`);
      }
      return notes;
    }

    function importQualityNotes(plan) {
      const analysis = sinavAnaliz();
      if (!analysis) return '';
      const scoredRows = plan.rows.filter(row => row.rowStudent.hasScores);
      const nameOf = index => fullName(scoredRows[index]?.rowStudent || {});
      const rows = scoredRows.flatMap((row, index) => Object.entries(row.rowStudent.subjects || {}).map(([subject, item]) => ({ id: index, subject, d: item?.d, y: item?.y, b: item?.b })));
      const notes = analysis.countConsistency(rows).map(issue => `${escapeHtml(issue.subject)}: çoğu öğrencide ${issue.expected} soru var, ${issue.outliers.length} satırda farklı (${issue.outliers.slice(0, 4).map(item => escapeHtml(nameOf(item.id))).join(', ')}${issue.outliers.length > 4 ? '…' : ''}).`);
      const missing = analysis.missingSubjects(Object.fromEntries(scoredRows.map((row, index) => [index, row.rowStudent.subjects])), plan.subjects);
      if (missing.length) notes.push(`${missing.length} öğrencinin bazı ders sonuçları boş${plan.meta.scoring?.pointTotal ? '; puanlı sınavda boş ders 0 puan sayılır' : ''} (${missing.slice(0, 4).map(item => escapeHtml(nameOf(item.id))).join(', ')}${missing.length > 4 ? '…' : ''}).`);
      return notes.length ? `<div class="note-item import-quality"><strong>Kaydetmeden önce kontrol edin</strong><ul>${notes.map(note => `<li>${note}</li>`).join('')}</ul></div>` : '';
    }

    function editManualExam(examId, stage = 'key') {
      const exam = activeExams().find(item => item.id === examId && item.sourceFile === 'Elle giriş');
      if (!exam) return;
      if (!canDiscardManualExam()) return;
      resetManualExam();
      editingManualExamId = exam.id;
      manualDraftClassId = state.activeClassId;
      Object.entries(exam.results || {}).forEach(([studentId, result]) => {
        manualDraft[studentId] = Object.fromEntries(Object.entries(result.subjects || {}).map(([subject, values]) => [subject, {d: values.d, y: values.y, b: values.b}]));
      });
      els.manualExamName.value = exam.name;
      els.manualExamType.value = exam.type || 'Deneme';
      els.manualExamCategory.value = examCategory(exam);
      els.manualEntryMode.value = exam.answerSheet ? 'answers' : 'counts';
      els.manualEntryMode.disabled = true;
      manualAnswerDraft = exam.answerSheet ? JSON.parse(JSON.stringify(exam.answerSheet)) : null;
      if (manualAnswerDraft) manualOpticalStage = stage;
      els.manualExamDate.value = exam.date || today();
      els.manualSubjects.value = exam.subjects.join(', ');
      els.manualSubjectPoints.value = subjectPointText(exam.scoring);
      els.manualMaxScore.value = normalizeScoringOptions(exam.scoring).maxScore;
      const divisor = normalizeScoringOptions(exam.scoring).penaltyDivisor;
      els.manualPenaltyRule.value = String(divisor);
      els.manualWrongPenalty.checked = divisor === 3;
      els.manualShowRankings.checked = !!exam.showRankings;
      els.manualExamScope.value = exam.scope || 'class';
      renderManualExamSelectors();
      els.manualStudent.value = manualIndividual() ? (exam.targetStudentId || Object.keys(exam.results || {})[0] || '') :
        manualOptical() ? (activeStudents().find(student => !exam.answerSheet.answers?.[student.id]) || activeStudents()[0])?.id || '' : '__all__';
      els.saveManualExamBtn.textContent = 'Değişiklikleri Kaydet';
      els.manualExamStatus.textContent = `${exam.name} düzenleniyor`;
      renderManualExamEntry();
      focusManualExam();
    }

    function saveManualExam(options = {}) {
      const name = els.manualExamName.value.trim();
      const subjects = parseSubjectList(els.manualSubjects.value);
      if (!name) {
        if (!options.automatic) toast("Elle sınav için sınav adını yazın.");
        return false;
      }
      if (!subjects.length) {
        if (!options.automatic) toast("En az bir ders adı yazın.");
        return false;
      }
      if (!manualOptical() && !els.manualExamEntry.querySelector("[data-manual-student]")) renderManualExamEntry();

      collectManualExamDraft();
      const existing = activeExams().find(exam => exam.id === editingManualExamId);
      const examDate = els.manualExamDate.value || today();
      const duplicate = !existing && activeExams().find(exam => normalize(exam.name) === normalize(name) && (exam.date || '') === examDate);
      if (duplicate) {
        // Aynı sınavın iki kez girilmesi analizlerde ve sıralamada çift sayılır.
        if (options.automatic) {
          els.manualExamStatus.textContent = 'Aynı ad ve tarihte kayıtlı bir sınav var. Adı değiştirin ya da "Sınavı Kaydet" ile onaylayın.';
          return false;
        }
        if (!confirm(`"${duplicate.name}" adlı ve ${formatDate(examDate)} tarihli bir sınav zaten kayıtlı. Yine de yeni bir sınav olarak kaydedilsin mi?`)) return false;
      }
      let scoring, results, answerSheet;
      try {
        scoring = manualExamScoring(subjects);
        if (manualOptical()) {
          const draft = syncManualAnswerDraft(subjects);
          let answers = draft.answers;
          if (options.keyOnly || options.studentOnly) {
            answers = { ...existing?.answerSheet?.answers };
            if (options.studentOnly) {
              const id = options.studentOnly;
              if (!existing?.answerSheet || !manualOpticalRoster().some(student => student.id === id)) throw new Error('Öğrenci veya kayıtlı cevap anahtarı bulunamadı.');
              if (options.remove) delete answers[id];
              else {
                const row = draft.answers[id];
                const incomplete = opticalStudentProgress(subjects, row, draft.keys, draft.choices).find(item => item.marked !== item.total);
                if (incomplete) throw new Error(incomplete.subject + ': İşaretlenmemiş soruları tamamlayın veya boş olarak işaretleyin.');
                answers[id] = row;
              }
            }
          }
          ({ results, answerSheet } = evaluateManualAnswers(subjects, scoring, { ...draft, answers }));
        }
        else results = manualExamResults(subjects, scoring);
        if (manualIndividual()) {
          const target = els.manualStudent.value;
          if (!activeStudents().some(student => student.id === target)) throw new Error('Bireysel deneme için bir öğrenci seçin.');
          if (Object.keys(results).some(id => id !== target)) throw new Error('Bireysel denemede yalnız seçili öğrencinin sonucu olabilir. Diğer sonuçları kaldırın veya yeni sınav açın.');
        }
      } catch (error) { if (!options.automatic) toast(error.message); return false; }
      if (!answerSheet && !Object.keys(results).length) { if (!options.automatic) toast('En az bir öğrenci için sonuç girin.'); return false; }

      const missingStudents = manualIndividual() ? [] : activeStudents().filter((student) => !results[student.id]);
      if (!options.automatic && !options.keepOpen && Object.keys(results).length && missingStudents.length && manualDraftDirty &&
          !confirm(`${missingStudents.length} öğrencinin sonucu boş. Sınav tamamlanmış olarak kapatılsın mı?`)) return false;

      if (existing?.answerSheet && Object.keys(existing.answerSheet.keys || {}).some(subject =>
        !subjects.includes(subject) && Object.values(manualAnswerDraft.answers).some(row => /[^_]/.test(row[subject] || '')))) {
        toast('Cevap girilmiş bir dersi kaldırmadan önce öğrenci cevaplarını temizleyin.');
        return false;
      }
      const exam = {
        ...existing,
        id: existing?.id || uid("exam"),
        classId: state.activeClassId,
        name,
        type: els.manualExamType.value.trim() || 'Deneme',
        category: els.manualExamCategory.value || 'general',
        targetStudentId: manualIndividual() ? els.manualStudent.value : undefined,
        answerSheet,
        entryMode: 'manual',
        date: examDate,
        sourceFile: "Elle giriş",
        scope: manualIndividual() ? 'class' : els.manualExamScope.value,
        showRankings: !manualIndividual() && els.manualShowRankings.checked,
        scoring,
        subjects,
        results,
        participants: makeParticipantsFromResults(results),
        importWarnings: {
          missingStudentIds: missingStudents.map((student) => student.id),
          noScoreNames: missingStudents.map(fullName),
          skippedNew: 0
        },
        importedAt: existing?.importedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const previousExams = state.exams.slice();
      if (exam.topicEvidence) exam.topicEvidence = Object.fromEntries(Object.entries(exam.topicEvidence).filter(([id]) => Object.hasOwn(results, id)));
      if (existing) state.exams[state.exams.indexOf(existing)] = exam;
      else state.exams.push(exam);
      if (!saveState()) { state.exams = previousExams; return false; }
      if (options.automatic || options.keepOpen) {
        editingManualExamId = exam.id;
        els.manualEntryMode.disabled = true;
        if (options.remove) delete manualAnswerDraft.answers[options.studentOnly];
        if (options.keyOnly) renderManualExamSelectors();
        manualDraftDirty = !!answerSheet && manualOpticalRoster().some(student => opticalStudentHasChanges(student.id, answerSheet.answers));
        els.manualExamStatus.textContent = answerSheet ? `${exam.name} · ${Object.keys(results).length} sonuç kayıtlı${manualDraftDirty ? ' · Kaydedilmemiş optik var' : ''}` :
          `Cihaza kaydedildi · ${Object.keys(results).length} öğrenci`;
        els.saveManualExamBtn.textContent = "Sınavı Bitir";
        renderExams();
        renderDashboard();
        renderReportSelectors();
      } else {
        resetManualExam();
        renderAll();
      }
      return true;
    }

    function parseSubjectList(value) {
      return Array.from(new Set(cleanCell(value)
        .split(/[,;\n]+/)
        .map((item) => cleanName(item).toLocaleUpperCase("tr-TR"))
        .filter(Boolean)));
    }

    function compressImageFile(file, options = {}) {
      const maxSize = options.maxSize || 520;
      const quality = options.quality || .78;
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Fotoğraf okunamadı."));
        reader.onload = () => {
          const image = new Image();
          image.onerror = () => reject(new Error("Fotoğraf yüklenemedi."));
          image.onload = () => {
            const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
            const width = Math.max(1, Math.round(image.naturalWidth * scale));
            const height = Math.max(1, Math.round(image.naturalHeight * scale));
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(image, 0, 0, width, height);
            resolve(canvas.toDataURL("image/jpeg", quality));
          };
          image.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    async function compactStoredPhotos() {
      const tasks = [];
      if (state.teacher?.photo && state.teacher.photo.length > 180000) {
        tasks.push(resizeDataUrl(state.teacher.photo).then((photo) => { state.teacher.photo = photo; }));
      }
      if (state.teacher?.schoolLogo && state.teacher.schoolLogo.length > 140000) {
        tasks.push(resizeDataUrl(state.teacher.schoolLogo, { maxSize: 360, quality: .82 }).then((logo) => { state.teacher.schoolLogo = logo; }));
      }
      state.students.forEach((student) => {
        if (student.photo && student.photo.length > 180000) {
          tasks.push(resizeDataUrl(student.photo).then((photo) => { student.photo = photo; }));
        }
      });
      if (!tasks.length) return;
      try {
        await Promise.all(tasks);
        saveState();
        renderAll();
      } catch (error) {
        console.warn("Fotoğraf küçültme tamamlanamadı", error);
      }
    }

    function resizeDataUrl(dataUrl, options = {}) {
      const maxSize = options.maxSize || 520;
      const quality = options.quality || .76;
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onerror = () => reject(new Error("Kayıtlı fotoğraf işlenemedi."));
        image.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
          const width = Math.max(1, Math.round(image.naturalWidth * scale));
          const height = Math.max(1, Math.round(image.naturalHeight * scale));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(image, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        image.src = dataUrl;
      });
    }

    function renderExams() {
      const category = els.examCategoryFilter.value;
      const exams = activeExams().filter(exam => !category || examCategory(exam) === category);
      els.examList.innerHTML = exams.map((exam) => {
        const resultCount = Object.keys(exam.results || {}).length;
        const missingCount = exam.importWarnings?.missingStudentIds?.length || 0;
        const warningText = missingCount ? ` · ${missingCount} eksik/boş öğrenci uyarısı` : "";
        const scoringText = examScoringSummary(exam);
        return `
          <div class="exam-row">
            <div>
              <h4>${escapeHtml(exam.name)}</h4>
              <p><span class="badge blue">${examCategories[examCategory(exam)]}</span> ${formatDate(exam.date)}${exam.answerSheet ? ' · Cevap anahtarı' : ''} · ${resultCount} öğrenci · ${exam.subjects.map(escapeHtml).join(", ")}${scoringText}${warningText}</p>
            </div>
            <div class="actions">
              <button class="ghost-btn" data-exam-report="${escapeHtml(exam.id)}">Karne</button>
              ${exam.answerSheet ? `<button class="primary-btn" data-exam-optical="${escapeHtml(exam.id)}">Optik İşaretle</button>` : ''}
              ${exam.sourceFile === 'Elle giriş' ? `<button class="ghost-btn" data-exam-edit="${escapeHtml(exam.id)}">${exam.answerSheet ? 'Cevap Anahtarını Düzenle' : 'Düzenle'}</button>` : ''}
              ${examCategory(exam) !== 'individual' ? `<button class="ghost-btn" data-exam-ranking="${escapeHtml(exam.id)}">Sınıf Sıralaması</button>` : ''}
              <button class="danger-btn" data-exam-delete="${escapeHtml(exam.id)}">Sil</button>
            </div>
          </div>
        `;
      }).join("") || `<div class="empty">${category ? 'Bu kategoride sınav yok.' : 'Henüz sınav yok.'}</div>`;

      els.examList.querySelectorAll("[data-exam-delete]").forEach((button) => {
        button.addEventListener("click", () => deleteExam(button.dataset.examDelete));
      });
      els.examList.querySelectorAll('[data-exam-edit]').forEach(button => {
        button.addEventListener('click', () => editManualExam(button.dataset.examEdit));
      });
      els.examList.querySelectorAll('[data-exam-optical]').forEach(button => {
        button.addEventListener('click', () => editManualExam(button.dataset.examOptical, 'students'));
      });
      els.examList.querySelectorAll('[data-exam-ranking]').forEach(button => {
        button.addEventListener('click', () => {
          showView('reportsView');
          els.reportType.value = 'rankingList';
          els.rankingExam.value = button.dataset.examRanking;
          els.rankingScope.value = 'class';
          renderReportOptions();
          renderRankingFilters();
          buildReport();
        });
      });
      els.examList.querySelectorAll("[data-exam-report]").forEach((button) => {
        button.addEventListener("click", () => {
          showView("reportsView");
          const exam = activeExams().find(item => item.id === button.dataset.examReport);
          els.reportType.value = 'academic';
          els.reportExam.value = button.dataset.examReport;
          if (examCategory(exam) === 'individual' && activeStudents().some(student => student.id === exam.targetStudentId)) els.reportStudent.value = exam.targetStudentId;
          renderReportOptions();
          updateSubjectPicker();
          buildReport();
        });
      });
    }

    function renderUpdateExamSelect() {
      const currentValue = els.updateExamSelect.value;
      els.updateExamSelect.innerHTML = `<option value="">Yeni sınav olarak ekle</option>` + activeExams().filter(exam => !exam.answerSheet && examCategory(exam) !== 'individual').map((exam) => (
        `<option value="${escapeHtml(exam.id)}">${escapeHtml(exam.name)} · ${formatDate(exam.date)} · ${scopeLabel(exam.scope)}</option>`
      )).join("");
      if (currentValue && state.exams.some((exam) => exam.id === currentValue)) els.updateExamSelect.value = currentValue;
    }

    function handleUpdateExamSelection() {
      const exam = state.exams.find((item) => item.id === els.updateExamSelect.value);
      if (!exam) {
        if (els.examImportType) els.examImportType.value = "Deneme";
        els.examImportCategory.value = "general";
        els.examWrongPenalty.checked = false;
        els.examSubjectPoints.value = "";
        return;
      }
      els.examName.value = exam.name;
      if (els.examImportType) els.examImportType.value = exam.type || "Deneme";
      els.examImportCategory.value = examCategory(exam);
      els.examDate.value = exam.date || today();
      els.examScope.value = exam.scope || "class";
      els.showRankings.checked = !!exam.showRankings;
      els.examWrongPenalty.checked = !!exam.scoring?.wrongPenalty;
      els.examSubjectPoints.value = subjectPointText(exam.scoring);
      els.examMaxScore.value = normalizeScoringOptions(exam.scoring).maxScore;
      toast("Seçili sınav yeni Excel verisiyle güncellenecek.");
    }

    function deleteExam(examId) {
      const exam = state.exams.find((item) => item.id === examId);
      if (!exam || !confirm(`${exam.name} sınavı silinsin mi?`)) return;
      const previous = state.exams;
      state.exams = state.exams.filter((item) => item.id !== examId);
      if (!saveState()) { state.exams = previous; return; }
      if (editingManualExamId === examId) resetManualExam();
      renderAll();
      toast("Sınav silindi.");
    }

    function isBookAssessment(exam) {
      return exam?.category === 'book' && exam.type === bookAssessmentType;
    }

    function activeBookAssessments() {
      return state.exams.filter(exam => exam.classId === state.activeClassId && isBookAssessment(exam))
        .sort((a, b) => String(b.date).localeCompare(String(a.date)) ||
          String(b.importedAt || '').localeCompare(String(a.importedAt || '')) || compareFeedbackExams(b, a));
    }

    function bookAssessmentCounts(questions, correct, wrong) {
      return window.KemalAgendaBookResults.counts(questions, correct, wrong);
    }

    function bindBookAssessments() {
      const $ = id => document.getElementById(id);
      const panel = $('bookAssessmentPanel');
      const dialog = $('bookAssessmentDialog');
      if (!panel || !dialog) return;
      const open = () => {
        panel.hidden = false;
        $('openBookAssessments').setAttribute('aria-expanded', 'true');
        renderBookAssessments();
        $('bookAssessmentHeading').focus();
      };
      $('openBookAssessments').addEventListener('click', () => {
        if (panel.hidden) open();
        else { panel.hidden = true; $('openBookAssessments').setAttribute('aria-expanded', 'false'); }
      });
      $('agendaBooksShortcut').addEventListener('click', () => { showView('examsView'); open(); });
      $('addBookAssessment').addEventListener('click', () => openBookAssessmentForm());
      $('bookStudentFilter').addEventListener('change', renderBookAssessments);
      $('reportBookMode').addEventListener('change', () => { renderReportOptions(); buildReport(); });
      $('closeBookAssessment').addEventListener('click', () => dialog.close());
      dialog.addEventListener('close', () => { bookDraft = null; });
      $('bookAssessmentModes').addEventListener('click', event => {
        const button = event.target.closest('[data-book-mode]');
        if (button && !button.disabled) setBookAssessmentMode(button.dataset.bookMode);
      });
      $('bookAssessmentForm').addEventListener('input', () => { updateBookAssessmentPreview(); updateBookBulkRows(); });
      $('bookAssessmentForm').addEventListener('submit', event => { event.preventDefault(); saveBookAssessment(); });
      $('bookAssessmentHistory').addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.dataset.bookEdit) openBookAssessmentForm(button.dataset.bookEdit);
        if (button.dataset.bookDelete) {
          const exam = activeBookAssessments().find(item => item.id === button.dataset.bookDelete);
          if (exam && confirm('Değerlendirme silinsin mi? Daha önce velilere gönderilen kopyaları Paylaşım Geçmişi’nden geri çekebilirsiniz.')) {
            const previous = state.exams;
            state.exams = state.exams.filter(item => item !== exam);
            if (!saveState()) state.exams = previous;
            renderBookAssessments();
            buildReport();
          }
        }
        if (button.dataset.bookShare) {
          const exam = activeBookAssessments().find(item => item.id === button.dataset.bookShare);
          if (exam) document.getElementById('familyShareBtn').dispatchEvent(new CustomEvent('agenda-book-share', {
            detail: { studentId: button.dataset.bookStudent, examId: exam.id }
          }));
        }
      });
    }

    function openBookAssessmentForm(id, requestedMode = 'class') {
      const $ = key => document.getElementById(`bookAssessment${key}`);
      const students = activeStudents();
      if (!students.length) { toast('Önce sınıfa bir öğrenci ekleyin.'); return; }
      const exam = id && activeBookAssessments().find(item => item.id === id);
      if (id && !exam) return;
      const filter = document.getElementById('bookStudentFilter').value;
      const existingStudentId = exam?.targetStudentId || Object.keys(exam?.results || {})[0];
      const isBulk = exam ? exam.entryMode === 'class' || (!exam.entryMode && !exam.targetStudentId && Object.keys(exam.results || {}).length > 1) : requestedMode === 'class';
      const mode = exam ? (isBulk ? 'class' : 'single') : requestedMode;
      const total = exam && !isBulk ? exam.results?.[existingStudentId]?.total : null;
      bookDraft = { id, classId: state.activeClassId, owner: cloudSync.userId, mode };
      $('Student').innerHTML = students.map(student => `<option value="${escapeHtml(student.id)}">${escapeHtml(fullName(student))}</option>`).join('');
      $('Student').value = existingStudentId || filter || students[0].id;
      $('Student').disabled = !!exam;
      $('Date').value = exam?.date || today();
      $('Name').value = exam?.name || '';
      $('Questions').value = total?.questionCount ?? Object.values(exam?.results || {})[0]?.total?.questionCount ?? '';
      $('Correct').value = total?.d ?? '';
      $('Wrong').value = total?.y ?? '';
      $('Include').checked = exam?.includeInAcademic === true;
      $('DialogTitle').textContent = exam ? 'Kitap Değerlendirmesini Düzenle' : mode === 'class' ? 'Sınıfça Kitap Değerlendirmesi' : 'Tek Öğrenci Kitap Değerlendirmesi';
      document.getElementById('bookAssessmentModes').querySelectorAll('[data-book-mode]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.bookMode === mode));
        button.disabled = !!exam;
      });
      renderBookAssessmentMode();
      renderBookBulkRoster(exam?.results || {});
      updateBookAssessmentPreview();
      $('Dialog').showModal();
      $('Name').focus();
    }

    function setBookAssessmentMode(mode) {
      if (!['class', 'single'].includes(mode) || !bookDraft || bookDraft.id) return;
      bookDraft.mode = mode;
      document.getElementById('bookAssessmentModes').querySelectorAll('[data-book-mode]').forEach(button =>
        button.setAttribute('aria-pressed', String(button.dataset.bookMode === mode)));
      document.getElementById('bookAssessmentDialogTitle').textContent = mode === 'class' ? 'Sınıfça Kitap Değerlendirmesi' : 'Tek Öğrenci Kitap Değerlendirmesi';
      document.getElementById('bookAssessmentSave').textContent = mode === 'class' ? 'Sınıf Değerlendirmesini Kaydet' : 'Değerlendirmeyi Kaydet';
      renderBookAssessmentMode();
      updateBookAssessmentPreview();
    }

    function renderBookAssessmentMode() {
      const isBulk = bookDraft?.mode === 'class';
      document.querySelectorAll('.book-single-field').forEach(field => { field.hidden = isBulk; });
      document.getElementById('bookAssessmentBulkField').hidden = !isBulk;
      document.getElementById('bookAssessmentSave').textContent = isBulk ? 'Sınıf Değerlendirmesini Kaydet' : 'Değerlendirmeyi Kaydet';
    }

    function renderBookBulkRoster(results = {}) {
      const roster = document.getElementById('bookAssessmentBulkRoster');
      const students = activeStudents();
      document.getElementById('bookAssessmentBulkTitle').textContent = `${activeClass()?.name || 'Sınıf'} · Öğrenci listesi`;
      document.getElementById('bookAssessmentBulkCount').textContent = `${students.length} öğrenci`;
      roster.innerHTML = `<div class="book-bulk-table-wrap"><table class="book-bulk-table"><thead><tr><th scope="col">Öğrenci</th><th scope="col">Doğru</th><th scope="col">Yanlış</th><th scope="col">Boş</th><th scope="col">Başarı</th></tr></thead><tbody>${students.map(student => {
        const result = results[student.id]?.total;
        return `<tr data-book-bulk-student="${escapeHtml(student.id)}"><th scope="row"><strong>${escapeHtml(fullName(student))}</strong><small>${student.schoolNo ? `No: ${escapeHtml(student.schoolNo)}` : 'Okul numarası yok'}</small></th><td data-label="Doğru"><input data-book-count="correct" type="number" inputmode="numeric" min="0" max="1000" step="1" value="${result ? escapeHtml(result.d) : ''}" aria-label="${escapeHtml(fullName(student))} doğru sayısı"></td><td data-label="Yanlış"><input data-book-count="wrong" type="number" inputmode="numeric" min="0" max="1000" step="1" value="${result ? escapeHtml(result.y) : ''}" aria-label="${escapeHtml(fullName(student))} yanlış sayısı"></td><td data-label="Boş" data-book-preview="blank">${result ? escapeHtml(result.b) : '—'}</td><td data-label="Başarı" data-book-preview="percent">${result ? formatPercent(result.percent) : '—'}</td></tr>`;
      }).join('')}</tbody></table></div>`;
    }

    function updateBookBulkRows() {
      if (bookDraft?.mode !== 'class') return;
      const questionInput = document.getElementById('bookAssessmentQuestions');
      const questions = questionInput.value.trim() === '' ? null : Number(questionInput.value);
      document.querySelectorAll('[data-book-bulk-student]').forEach(row => {
        const correctInput = row.querySelector('[data-book-count="correct"]');
        const wrongInput = row.querySelector('[data-book-count="wrong"]');
        const correctText = correctInput.value.trim(), wrongText = wrongInput.value.trim();
        const blankCell = row.querySelector('[data-book-preview="blank"]');
        const percentCell = row.querySelector('[data-book-preview="percent"]');
        if (!correctText && !wrongText) { blankCell.textContent = '—'; percentCell.textContent = 'Katılmadı'; row.removeAttribute('data-book-invalid'); return; }
        if (!Number.isSafeInteger(questions) || !correctText || !wrongText) { blankCell.textContent = '—'; percentCell.textContent = 'Kontrol edin'; row.dataset.bookInvalid = 'true'; return; }
        const counts = bookAssessmentCounts(questions, Number(correctText), Number(wrongText));
        if (!counts) { blankCell.textContent = '—'; percentCell.textContent = 'Soru sayısını aşıyor'; row.dataset.bookInvalid = 'true'; return; }
        blankCell.textContent = String(counts.b);
        percentCell.textContent = formatPercent(100 * counts.d / questions);
        row.removeAttribute('data-book-invalid');
      });
    }

    function bookCountsFromForm() {
      const fields = ['Questions', 'Correct', 'Wrong'].map(key => document.getElementById(`bookAssessment${key}`).value);
      return fields.some(value => value.trim() === '') ? null : bookAssessmentCounts(...fields.map(Number));
    }

    function updateBookAssessmentPreview() {
      const preview = document.getElementById('bookAssessmentPreview');
      if (bookDraft?.mode === 'class') {
        updateBookBulkRows();
        const rows = [...document.querySelectorAll('[data-book-bulk-student]')];
        const participants = rows.filter(row => row.querySelector('[data-book-count="correct"]').value.trim() || row.querySelector('[data-book-count="wrong"]').value.trim()).length;
        const invalid = rows.some(row => row.dataset.bookInvalid === 'true');
        preview.textContent = invalid ? 'Kırmızı işaretli satırlarda doğru/yanlış sayılarını ve toplam soru sayısını kontrol edin.' : `${participants} öğrenci için sonuç hazır · Boşlar otomatik hesaplanır.`;
        return;
      }
      const counts = bookCountsFromForm();
      preview.textContent = counts
        ? `${counts.b} boş · ${formatPercent(100 * counts.d / Number(document.getElementById('bookAssessmentQuestions').value))} başarı`
        : 'Doğru ve yanlış toplamı soru sayısını aşamaz.';
    }

    function saveBookAssessment() {
      const $ = key => document.getElementById(`bookAssessment${key}`);
      if (bookDraft?.classId !== state.activeClassId || bookDraft?.owner !== cloudSync.userId) { toast('Sınıf veya hesap değişti. Formu yeniden açın.'); return; }
      const existing = bookDraft.id && activeBookAssessments().find(item => item.id === bookDraft.id);
      const date = $('Date').value;
      const name = $('Name').value.trim();
      const questions = Number($('Questions').value);
      if (!name || name.length > 160 || !parseDateValue(date) || !Number.isSafeInteger(questions) || questions < 1 || questions > 1000) {
        toast('Kitap adını, tarihi ve toplam soru sayısını kontrol edin.');
        return;
      }
      const results = {};
      let targetStudentId;
      if (bookDraft.mode === 'class') {
        const rows = [...document.querySelectorAll('[data-book-bulk-student]')];
        if (rows.some(row => row.dataset.bookInvalid === 'true')) { toast('Kırmızı işaretli sonuçları düzeltin.'); return; }
        rows.forEach(row => {
          const correct = row.querySelector('[data-book-count="correct"]').value.trim();
          const wrong = row.querySelector('[data-book-count="wrong"]').value.trim();
          if (!correct && !wrong) return;
          const counts = bookAssessmentCounts(questions, Number(correct), Number(wrong));
          if (counts) results[row.dataset.bookBulkStudent] = makeResult({ [bookSubject]: counts }, { maxScore: 100 });
        });
        if (!Object.keys(results).length) { toast('En az bir öğrencinin doğru ve yanlış sayılarını girin.'); return; }
      } else {
        const student = activeStudents().find(item => item.id === $('Student').value);
        const counts = bookCountsFromForm();
        if (!student || (bookDraft.id && (!existing || existing.targetStudentId !== student.id)) || !counts) {
          toast('Öğrenciyi ve geçerli doğru/yanlış sayılarını kontrol edin.');
          return;
        }
        targetStudentId = student.id;
        results[student.id] = makeResult({ [bookSubject]: counts }, { maxScore: 100 });
      }
      const exam = {
        ...existing, id: existing?.id || uid('book'), classId: state.activeClassId, name, date,
        type: bookAssessmentType, category: 'book', entryMode: bookDraft.mode, ...(targetStudentId ? { targetStudentId } : { targetStudentId: undefined }), includeInAcademic: $('Include').checked,
        sourceFile: bookDraft.mode === 'class' ? 'Sınıf kitap değerlendirmesi' : bookAssessmentType, subjects: [bookSubject], results,
        scoring: normalizeScoringOptions({ maxScore: 100 }), showRankings: false, scope: 'class',
        importedAt: existing?.importedAt || new Date().toISOString(), updatedAt: new Date().toISOString()
      };
      const previous = state.exams;
      state.exams = existing ? previous.map(item => item === existing ? exam : item) : [...previous, exam];
      if (!saveState()) { state.exams = previous; return; }
      const savedMode = bookDraft.mode;
      $('Dialog').close();
      document.getElementById('bookStudentFilter').value = targetStudentId || Object.keys(results)[0];
      renderBookAssessments();
      buildReport();
      toast(savedMode === 'class' ? `${Object.keys(results).length} öğrencinin kitap değerlendirmesi kaydedildi.` : 'Kitap değerlendirmesi kaydedildi.');
    }

    function bookHistory(studentId, includedOnly = false) {
      return activeBookAssessments().filter(exam => bookResult(exam, studentId) &&
        isFiniteNumber(bookResult(exam, studentId).total?.percent) && (!includedOnly || exam.includeInAcademic === true)).reverse();
    }

    function bookResult(exam, studentId) { return exam?.results?.[studentId] || null; }

    function bookClassStats(exam) {
      return window.KemalAgendaBookResults.bookClassStats(activeBookAssessments(), exam, normalize);
    }

    function reportBookMode() {
      return document.getElementById('reportBookMode')?.value || 'academic';
    }

    function selectedExamsForFamily() {
      const mode = els.reportType.value === 'academic' ? reportBookMode() : 'academic';
      const ids = mode === 'books' ? [] : selectedExamSet().map(exam => exam.id);
      if (mode !== 'academic') {
        const student = els.reportStudent.value;
        ids.push(...activeBookAssessments().filter(exam =>
          (student === '__all__' ? Object.keys(exam.results || {}).length > 0 : !!bookResult(exam, student)) && (mode === 'books' || exam.includeInAcademic === true)).map(exam => exam.id));
      }
      return ids;
    }

    function bookProgressChart(exams, studentId) {
      const points = exams.map((exam, index) => {
        const result = bookResult(exam, studentId);
        const percent = clampPercent(result.total.percent);
        const stats = bookClassStats(exam);
        const average = stats.count > 1 ? stats.average : null;
        return { x: exams.length === 1 ? 192 : 56 + index * 274 / (exams.length - 1), y: 112 - 94 * percent / 100,
          averageY: isFiniteNumber(average) ? 112 - 94 * clampPercent(average) / 100 : null, percent, average, result, exam, index };
      });
      const showClassAverage = points.some(point => point.averageY !== null);
      return `<div class="book-trend"><div class="book-chart-area"><svg xmlns="http://www.w3.org/2000/svg" width="712" height="284" viewBox="0 0 356 142" preserveAspectRatio="xMidYMid meet" overflow="visible" role="img" aria-label="Öğrenci başarısının ve sınıf ortalamasının kitap değerlendirmeleri boyunca değişimi">
        ${[0,25,50,75,100].map(percent => {
          const y = 112 - 94 * percent / 100;
          return `<path d="M42 ${y}H344" stroke="#dce6ec"/><text x="37" y="${y + 4}" text-anchor="end" fill="#415565" font-size="12">%${percent}</text>`;
        }).join('')}
        ${showClassAverage ? `<polyline fill="none" stroke="#16806e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 4" points="${points.filter(p => p.averageY !== null).map(p => `${p.x},${p.averageY}`).join(' ')}"/>` : ''}
        <polyline fill="none" stroke="#df704f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="${points.map(p => `${p.x},${p.y}`).join(' ')}"/>
        ${points.map(p => `<text x="${p.x}" y="132" text-anchor="middle" font-size="12" fill="#415565">${p.index + 1}</text>`).join('')}
        </svg><div class="book-chart-points" aria-hidden="true">${points.map(p => `${p.averageY !== null ? `<span class="book-chart-point book-chart-point-class" data-book-point="class" style="left:calc(${(p.x / 356 * 100).toFixed(4)}% - 4.5px);top:calc(${(p.averageY / 142 * 100).toFixed(4)}% - 4.5px)" title="${escapeHtml(p.exam.name)} · Sınıf ortalaması ${formatPercent(p.average)}"></span>` : ''}<span class="book-chart-point book-chart-point-student" data-book-point="student" style="left:calc(${(p.x / 356 * 100).toFixed(4)}% - 6px);top:calc(${(p.y / 142 * 100).toFixed(4)}% - 6px)" title="${escapeHtml(p.exam.name)} · ${formatDate(p.exam.date)} · ${formatPercent(p.percent)}"></span>`).join('')}</div></div><div class="book-chart-legend"><span><i class="book-legend-student"></i>Öğrenci başarısı</span>${showClassAverage ? '<span><i class="book-legend-class"></i>Sınıf ortalaması</span>' : '<span>Karşılaştırma için aynı kitaba ait başka öğrenci sonucu bekleniyor</span>'}</div></div>`;
    }

    function bookFeedback(exams, studentId, academicPercent) {
      const latestExam = exams.at(-1);
      const latest = bookResult(latestExam, studentId).total;
      const previous = exams.length > 1 ? bookResult(exams.at(-2), studentId).total : null;
      const stats = bookClassStats(latestExam);
      const rank = stats.rankFor(studentId);
      const delta = previous ? latest.percent - previous.percent : null;
      const progress = delta === null ? 'Bu ilk kitap kaydı; sonraki değerlendirmelerle okuma gelişimini birlikte izleyeceğiz.' :
        delta >= 5 ? `Önceki kitap değerlendirmesine göre ${formatNumber(delta)} yüzde puan ilerleme var.` :
          delta <= -5 ? `Önceki kitaba göre ${formatNumber(Math.abs(delta))} yüzde puanlık bir düşüş görülüyor; bunu yeni bir çalışma hedefi için ipucu olarak kullanalım.` :
            `Başarı önceki değerlendirmeye yakın; ${formatNumber(Math.abs(delta))} yüzde puanlık değişimle istikrarlı bir görünüm var.`;
      const strength = latest.percent >= 90 ? `${latest.d}/${latest.questionCount} doğru yanıtıyla metindeki ayrıntıları çok dikkatli yakalamış; bu güçlü okuma alışkanlığını sürdürmesi sevindirici.` :
        latest.percent >= 75 ? `${latest.d} doğru yanıtı, kitabın ana olay ve bilgilerini iyi takip ettiğini gösteriyor.` :
          latest.percent >= 50 ? `${latest.d} doğru yanıtla temel bölümleri yakalamış; metindeki ayrıntılara yeniden dönmek gelişimini destekler.` :
            `${latest.d} doğru yanıtla başlangıç noktası belli oldu; kitabı kısa bölümlere ayırıp her bölüm sonunda konuşmak yardımcı olabilir.`;
      const pattern = latest.y > latest.b && latest.y > 0 ? `${latest.y} yanlış yanıt, soruyu yanıtlamadan önce metinden kanıt bulma pratiğine ihtiyaç olduğunu düşündürüyor.` :
        latest.b > latest.y && latest.b > 0 ? `${latest.b} boş soru, emin olmadığı sorulara geri dönme ve seçenekleri eleme alışkanlığını çalışabileceğimizi gösteriyor.` :
          latest.y === 0 && latest.b === 0 ? 'Tüm soruları yanıtlamış; bir sonraki adım cevaplarını kitaptan örneklerle açıklamak olabilir.' :
            'Yanlış ve boş sayıları dengeli; soru kökünü dikkatle okuyup yanıtını metindeki bir ipucuyla doğrulaması iyi bir sonraki adım olur.';
      const target = Math.min(100, Math.max(Math.ceil((latest.percent + 5) / 5) * 5, stats.average !== null && stats.average > latest.percent + 10 ? Math.ceil((stats.average) / 5) * 5 : 0));
      const action = latest.y > latest.b && latest.y > 0 ? `Bir sonraki değerlendirmeye kadar her gün 10 dakika okuma yapıp, yanlış yanıtladığı soruların cevabını metinden bulsun.` :
        latest.b > 0 ? `Her okuma sonrası 2 soruyu kendi cümleleriyle yanıtlasın; emin olmadığı soruları sona bırakıp yeniden kontrol etsin.` :
          `Okuduğu bölümden bir ayrıntıyı anlatıp cevabını metindeki ipucuyla desteklesin.`;
      const comparison = stats.count > 1 ? `Sınıf ortalaması ${formatPercent(stats.average)}; ${rank}/${stats.count} katılımcı arasında.` : 'Sınıf karşılaştırması için bu değerlendirmede tek sonuç bulunuyor.';
      const academic = isFiniteNumber(academicPercent) ? ` Akademik sınav başarısıyla (${formatPercent(academicPercent)}) birlikte okunduğunda iki alan ayrı ayrı izleniyor.` : '';
      const goal = target > latest.percent ? `Bir sonraki kitap değerlendirmesinde hedefimiz en az %${formatNumber(target)} başarı.` : 'Bir sonraki kitapta da bu başarı düzeyini koruyup yanıtlarını metin kanıtlarıyla açıklamasını hedefleyelim.';
      return `<div class="book-feedback-grid"><section class="book-report-feedback"><h4>Okuma kurdu dönütü</h4><p>${strength} ${pattern} ${progress}</p></section><section class="book-report-feedback book-report-goal"><h4>Küçük okuma hedefi</h4><p>${action} ${goal}</p></section><section class="book-report-feedback book-report-parent"><h4>Veliye kısa not</h4><p>${escapeHtml(latestExam.name)} değerlendirmesinde ${latest.d} doğru, ${latest.y} yanlış ve ${latest.b} boş yanıtla başarı ${formatPercent(latest.percent)}. ${comparison}${academic}</p></section></div>`;
    }

    function bookReportSections(exams, studentId, academicPercent) {
      return Array.from({ length: Math.ceil(exams.length / 12) }, (_, index) => {
        const group = exams.slice(index * 12, (index + 1) * 12);
        const last = (index + 1) * 12 >= exams.length;
        return `<section data-book-section class="book-report-section"><div class="book-section-heading"><span class="book-kicker">OKUMA YOLCULUĞU</span><h3 class="report-section-title">Kitap gelişimi${exams.length > 12 ? ` · ${index + 1}` : ''}</h3><p>Öğrenci başarısı, sınıf ortalaması ve zaman içindeki değişim</p></div>
          ${bookProgressChart(group, studentId)}<div class="book-report-table"><table class="report-table"><thead><tr><th>Kitap / Tarih</th><th>Soru</th><th>D</th><th>Y</th><th>B</th><th>Başarı</th></tr></thead><tbody>
          ${group.map((exam, i) => {
            const t = bookResult(exam, studentId).total;
            const stats = bookClassStats(exam), rank = stats.rankFor(studentId);
            return `<tr><td><strong>${i + 1 + index * 12}. ${escapeHtml(exam.name)}</strong><br><small>${formatDate(exam.date)}${stats.count > 1 ? ` · Sınıf ort. ${formatPercent(stats.average)} · Sıra ${rank}/${stats.count}` : ''}</small></td><td>${t.questionCount}</td><td>${t.d}</td><td>${t.y}</td><td>${t.b}</td><td><strong>${formatPercent(t.percent)}</strong></td></tr>`;
          }).join('')}</tbody></table></div>
          ${last ? bookFeedback(exams, studentId, academicPercent) : ''}
        </section>`;
      }).join('');
    }

    function renderBookAssessments() {
      const filter = document.getElementById('bookStudentFilter');
      const history = document.getElementById('bookAssessmentHistory');
      if (!filter || !history) return;
      const previous = filter.value;
      const students = activeStudents();
      filter.innerHTML = students.map(student => `<option value="${escapeHtml(student.id)}">${escapeHtml(fullName(student))}</option>`).join('');
      if (students.some(student => student.id === previous)) filter.value = previous;
      const exams = bookHistory(filter.value);
      history.innerHTML = exams.length ? bookProgressChart(exams.slice(-12), filter.value) + exams.slice().reverse().map(exam => {
        const result = bookResult(exam, filter.value).total;
        const stats = bookClassStats(exam), rank = stats.rankFor(filter.value);
        return `<div class="exam-row"><div><h4>${escapeHtml(exam.name)}</h4><p>${formatDate(exam.date)} · ${result.d} doğru / ${result.y} yanlış / ${result.b} boş · ${formatPercent(result.percent)}${stats.count > 1 ? ` · Sınıf ort. ${formatPercent(stats.average)} · Sıra ${rank}/${stats.count}` : ''}${exam.includeInAcademic ? ' · Karneye dahil' : ''}</p></div>
          <div class="actions"><button class="ghost-btn" type="button" data-book-edit="${escapeHtml(exam.id)}">Düzenle</button>
          <button class="ghost-btn" type="button" data-book-share="${escapeHtml(exam.id)}" data-book-student="${escapeHtml(filter.value)}">Veliyle Paylaş</button>
          <button class="danger-btn" type="button" data-book-delete="${escapeHtml(exam.id)}">Sil</button></div></div>`;
      }).join('') : `<div class="empty">${students.length ? 'Bu öğrencinin kitap değerlendirmesi yok.' : 'Bu sınıfta öğrenci yok.'}</div>`;
    }

    function activeScheduleItems() {
      return (state.scheduleItems || []).filter((item) => item.classId === state.activeClassId);
    }

    function saveScheduleItem() {
      const lesson = els.scheduleLesson.value.trim();
      if (!lesson) {
        toast("Ders / etkinlik adını yazın.");
        return;
      }
      state.scheduleItems = state.scheduleItems || [];
      state.scheduleItems.push({
        id: uid("lesson"),
        classId: state.activeClassId,
        day: Number(els.scheduleDay.value),
        period: Number(els.schedulePeriod.value) || 1,
        time: els.scheduleTime.value.trim(),
        lesson,
        group: els.scheduleGroup.value.trim(),
        room: els.scheduleRoom.value.trim(),
        color: els.scheduleColor.value || "sky",
        note: els.scheduleNote.value.trim(),
        createdAt: new Date().toISOString()
      });
      saveState();
      renderSchedule();
      clearScheduleForm(false);
      toast("Ders programa eklendi.");
    }

    function clearScheduleForm(clearLesson = true) {
      els.scheduleDay.value = "1";
      els.schedulePeriod.value = "1";
      els.scheduleTime.value = "";
      if (clearLesson) els.scheduleLesson.value = "";
      els.scheduleGroup.value = "";
      els.scheduleRoom.value = "";
      els.scheduleColor.value = "sky";
      els.scheduleNote.value = "";
    }

    function renderSchedule() {
      if (!els.scheduleBoard) return;
      const days = [
        [1, "Pazartesi"],
        [2, "Salı"],
        [3, "Çarşamba"],
        [4, "Perşembe"],
        [5, "Cuma"],
        [6, "Cumartesi"]
      ];
      const items = activeScheduleItems();
      const periods = Array.from(new Set([1, 2, 3, 4, 5, 6, 7, 8, ...items.map((item) => item.period || 1)])).sort((a, b) => a - b);
      els.scheduleBoard.innerHTML = `
        <table>
          <thead><tr><th>Ders</th>${days.map(([, label]) => `<th>${label}</th>`).join("")}</tr></thead>
          <tbody>
            ${periods.map((period) => `
              <tr>
                <th>${period}. Ders</th>
                ${days.map(([day]) => `<td class="schedule-cell">${scheduleCellHtml(items.filter((item) => item.day === day && item.period === period))}</td>`).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
      `;
      els.scheduleBoard.querySelectorAll("[data-delete-schedule]").forEach((button) => {
        button.addEventListener("click", () => deleteScheduleItem(button.dataset.deleteSchedule));
      });
      const todayDay = new Date().getDay();
      const todayItems = items.filter((item) => item.day === todayDay).sort((a, b) => (a.period || 0) - (b.period || 0));
      els.scheduleSummary.innerHTML = todayItems.map((item) => lessonChipHtml(item, false)).join("") || `<div class="empty">Bugün için ders programı kaydı yok.</div>`;
    }

    function normalizeWeeklyPlan(input) {
      const periodCount = Math.max(6, Math.min(10, Number(input?.periodCount) || 8));
      const days = {};
      weeklyPlanDays.forEach(({ value }) => {
        const source = input?.days?.[value] || input?.days?.[String(value)] || [];
        days[value] = Array.from({ length: periodCount }, (_, index) => {
          const item = source[index] || {};
          return {
            lesson: cleanCell(item.lesson),
            activity: cleanCell(item.activity),
            book: cleanCell(item.book),
            homework: cleanCell(item.homework)
          };
        });
      });
      return {
        id: typeof input?.id === "string" ? input.id : uid("weekplan"),
        classId: typeof input?.classId === "string" ? input.classId : "",
        weekStart: isDateKey(input?.weekStart) ? input.weekStart : calendarMondayKey(new Date()),
        periodCount,
        periodTimes: Array.from({ length: periodCount }, (_, index) => cleanCell(input?.periodTimes?.[index]) || weeklyPlanDefaultTimes[index] || ""),
        days,
        announcements: cleanCell(input?.announcements),
        events: cleanCell(input?.events),
        createdAt: input?.createdAt || new Date().toISOString(),
        updatedAt: input?.updatedAt || null
      };
    }

    function blankWeeklyPlan(weekStart = weeklyPlanCursor) {
      return normalizeWeeklyPlan({ classId: state.activeClassId, weekStart, periodCount: 8 });
    }

    function cloneWeeklyPlan(plan) {
      return normalizeWeeklyPlan(JSON.parse(JSON.stringify(plan)));
    }

    function weeklyPlanForWeek(weekStart = weeklyPlanCursor) {
      const records = (state.weeklyPlans || []).filter(item => item.classId === state.activeClassId);
      const exact = records.find(item => item.weekStart === weekStart);
      if (exact) return { plan: cloneWeeklyPlan(exact), explicit: true, inheritedFrom: "" };
      const source = records
        .filter(item => item.weekStart < weekStart)
        .sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0];
      if (!source) return { plan: blankWeeklyPlan(weekStart), explicit: false, inheritedFrom: "" };
      const plan = cloneWeeklyPlan(source);
      plan.id = uid("weekplan");
      plan.weekStart = weekStart;
      plan.createdAt = new Date().toISOString();
      plan.updatedAt = null;
      return { plan, explicit: false, inheritedFrom: source.weekStart };
    }

    function weeklyPlanDate(dayValue, weekStart = weeklyPlanCursor) {
      const date = parseDateValue(weekStart) || new Date();
      date.setDate(date.getDate() + Number(dayValue) - 1);
      return date;
    }

    function weeklyPlanRangeLabel(weekStart = weeklyPlanCursor) {
      const start = weeklyPlanDate(1, weekStart);
      const end = weeklyPlanDate(5, weekStart);
      const options = { day: "2-digit", month: "long" };
      return `${start.toLocaleDateString("tr-TR", options)} – ${end.toLocaleDateString("tr-TR", { ...options, year: "numeric" })}`;
    }

    function weeklyPlanDayLabel(day, weekStart = weeklyPlanCursor) {
      const date = weeklyPlanDate(day.value, weekStart);
      return `${day.label}<small>${date.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" })}</small>`;
    }

    function weeklyPlanColor(lesson) {
      if (!cleanCell(lesson)) return { bg: "#f8fafc", line: "#cbd5e1", ink: "#334155" };
      const palettes = [
        { bg: "#e0f0ff", line: "#3f86c6", ink: "#1f5685" },
        { bg: "#e5f4df", line: "#66a84f", ink: "#3d7130" },
        { bg: "#fff0c9", line: "#d79e2f", ink: "#8a6218" },
        { bg: "#f9e0ee", line: "#c96599", ink: "#8d3b68" },
        { bg: "#e9e1fa", line: "#8065bd", ink: "#5c4692" },
        { bg: "#dff4f1", line: "#3c9a8c", ink: "#276e64" },
        { bg: "#ffe4d6", line: "#d47b4e", ink: "#8d4b2b" },
        { bg: "#e5eaf5", line: "#65769d", ink: "#455473" }
      ];
      const label = normalize(lesson);
      const known = [
        ["TURKCE", 0], ["MATEMATIK", 1], ["FEN", 2], ["HAYAT", 5],
        ["INGILIZCE", 3], ["GÖRSEL", 6], ["GORSEL", 6], ["MUZIK", 4],
        ["BEDEN", 3], ["SOSYAL", 7], ["DIN", 1], ["REHBERLIK", 5]
      ].find(([key]) => label.includes(key));
      if (known) return palettes[known[1]];
      let hash = 0;
      for (const char of label) hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
      return palettes[Math.abs(hash) % palettes.length];
    }

    function weeklyPlanColorStyle(lesson) {
      const color = weeklyPlanColor(lesson);
      return `--lesson-bg:${color.bg};--lesson-line:${color.line};--lesson-ink:${color.ink}`;
    }

    function showWeeklyPlanTab(tab) {
      const nextTab = tab === "preview" ? "preview" : "edit";
      if (nextTab === "preview" && pendingFormSaves.has("weeklyPlan") && !flushFormSave("weeklyPlan")) return;
      activeWeeklyPlanTab = nextTab;
      renderWeeklyPlanTabState();
      if (nextTab === "preview") renderWeeklyPlanPreview(weeklyPlanForWeek().plan);
    }

    function renderWeeklyPlanTabState() {
      const isPreview = activeWeeklyPlanTab === "preview";
      if (els.weeklyPlanEditPane) els.weeklyPlanEditPane.hidden = isPreview;
      if (els.weeklyPlanPreviewPane) els.weeklyPlanPreviewPane.hidden = !isPreview;
      [els.weeklyPlanEditTab, els.weeklyPlanPreviewTab].filter(Boolean).forEach(button => {
        const selected = button.dataset.weeklyPlanTab === activeWeeklyPlanTab;
        button.setAttribute("aria-selected", String(selected));
        button.tabIndex = selected ? 0 : -1;
      });
    }

    function handleWeeklyPlanTabKeys(event) {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const tabs = [els.weeklyPlanEditTab, els.weeklyPlanPreviewTab].filter(Boolean);
      const current = tabs.indexOf(document.activeElement);
      if (current < 0) return;
      event.preventDefault();
      const index = event.key === "Home" ? 0
        : event.key === "End" ? tabs.length - 1
          : (current + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      tabs[index].focus();
      tabs[index].click();
    }

    function renderWeeklyPlan() {
      if (!els.weeklyPlanEditor || !els.weeklyPlanPrintSheet) return;
      const result = weeklyPlanForWeek();
      const plan = result.plan;
      els.weeklyPlanWeekTitle.textContent = weeklyPlanRangeLabel();
      els.weeklyPlanWeekInput.value = weeklyPlanCursor;
      els.weeklyPlanPeriodCount.value = String(plan.periodCount);
      els.weeklyPlanUseRepeatBtn.disabled = !result.explicit;
      els.weeklyPlanUseRepeatBtn.title = result.explicit ? "Bu haftaya özel değişiklikleri kaldır ve önceki planı yeniden kullan" : "Bu hafta zaten otomatik tekrar düzenini kullanıyor";
      els.weeklyPlanStatus.innerHTML = result.explicit
        ? `<strong>Bu hafta kaydedildi.</strong> Yapacağınız değişiklikler yalnızca ${escapeHtml(weeklyPlanRangeLabel())} haftasını etkiler.`
        : result.inheritedFrom
          ? `<strong>Otomatik tekrar açık.</strong> ${escapeHtml(weeklyPlanRangeLabel(result.inheritedFrom))} planı kullanılıyor; ilk değişiklikte bu haftaya özel kopya oluşur.`
          : `<strong>Yeni plan.</strong> Bu sınıf için ilk haftalık planınızı hazırlayın; sonraki haftalarda otomatik tekrar eder.`;
      [els.weeklyPlanDayTabs, els.weeklyPlanPreviewDayTabs].filter(Boolean).forEach(group => {
        group.querySelectorAll("[data-weekly-focus]").forEach(button => {
          button.setAttribute("aria-pressed", String(button.dataset.weeklyFocus === weeklyPlanDayFocus));
        });
      });
      els.weeklyPlanEditor.dataset.focusDay = weeklyPlanDayFocus;
      els.weeklyPlanEditor.innerHTML = weeklyPlanEditorHtml(plan);
      els.weeklyPlanAnnouncements.value = plan.announcements;
      els.weeklyPlanEvents.value = plan.events;
      renderWeeklyPlanPreview(plan);
      renderWeeklyPlanSaveBadge();
      renderWeeklyPlanTabState();
    }

    function weeklyPlanEditorHtml(plan) {
      return `
        <thead><tr>
          <th class="weekly-plan-period-head">Ders / Saat</th>
          ${weeklyPlanDays.map(day => `<th data-weekly-day-column="${day.value}" ${weeklyPlanDayFocus !== "all" && weeklyPlanDayFocus !== String(day.value) ? "hidden" : ""}>${weeklyPlanDayLabel(day)}</th>`).join("")}
        </tr></thead>
        <tbody>${Array.from({ length: plan.periodCount }, (_, index) => `
          <tr>
            <th class="weekly-plan-period-head">
              <strong>${index + 1}. Ders</strong>
              <input data-weekly-period-time="${index}" value="${escapeHtml(plan.periodTimes[index] || "")}" aria-label="${index + 1}. ders saati" placeholder="08.30-09.10">
            </th>
            ${weeklyPlanDays.map(day => {
              const item = plan.days[day.value][index] || {};
              const hidden = weeklyPlanDayFocus !== "all" && weeklyPlanDayFocus !== String(day.value);
              return `<td data-weekly-day-column="${day.value}" ${hidden ? "hidden" : ""} style="${weeklyPlanColorStyle(item.lesson)}">
                <div class="weekly-plan-cell" data-weekly-day="${day.value}" data-weekly-period="${index}">
                  <input data-weekly-field="lesson" value="${escapeHtml(item.lesson)}" aria-label="${day.label} ${index + 1}. ders adı" placeholder="Ders adı">
                  <textarea data-weekly-field="activity" aria-label="${day.label} ${index + 1}. ders etkinliği" placeholder="Yapılacak etkinlik / çalışma">${escapeHtml(item.activity)}</textarea>
                  <div class="weekly-plan-small-fields">
                    <input data-weekly-field="book" value="${escapeHtml(item.book)}" aria-label="${day.label} ${index + 1}. ders kitabı" placeholder="Kitap / sayfa">
                    <input data-weekly-field="homework" value="${escapeHtml(item.homework)}" aria-label="${day.label} ${index + 1}. ders ödevi" placeholder="Ödev">
                  </div>
                </div>
              </td>`;
            }).join("")}
          </tr>`).join("")}</tbody>`;
    }

    function collectWeeklyPlan() {
      const existing = weeklyPlanForWeek();
      const periodCount = Math.max(6, Math.min(10, Number(els.weeklyPlanPeriodCount.value) || existing.plan.periodCount || 8));
      const plan = normalizeWeeklyPlan({
        ...existing.plan,
        classId: state.activeClassId,
        weekStart: weeklyPlanCursor,
        periodCount,
        periodTimes: Array.from({ length: periodCount }, (_, index) => els.weeklyPlanEditor.querySelector(`[data-weekly-period-time="${index}"]`)?.value || weeklyPlanDefaultTimes[index] || ""),
        announcements: els.weeklyPlanAnnouncements.value,
        events: els.weeklyPlanEvents.value,
        updatedAt: new Date().toISOString()
      });
      weeklyPlanDays.forEach(day => {
        plan.days[day.value] = Array.from({ length: periodCount }, (_, index) => {
          const cell = els.weeklyPlanEditor.querySelector(`[data-weekly-day="${day.value}"][data-weekly-period="${index}"]`);
          return {
            lesson: cell?.querySelector('[data-weekly-field="lesson"]')?.value.trim() || "",
            activity: cell?.querySelector('[data-weekly-field="activity"]')?.value.trim() || "",
            book: cell?.querySelector('[data-weekly-field="book"]')?.value.trim() || "",
            homework: cell?.querySelector('[data-weekly-field="homework"]')?.value.trim() || ""
          };
        });
      });
      return plan;
    }

    function storeWeeklyPlan(plan) {
      state.weeklyPlans = state.weeklyPlans || [];
      const index = state.weeklyPlans.findIndex(item => item.classId === plan.classId && item.weekStart === plan.weekStart);
      if (index >= 0) {
        plan.id = state.weeklyPlans[index].id;
        plan.createdAt = state.weeklyPlans[index].createdAt || plan.createdAt;
        state.weeklyPlans[index] = plan;
      } else {
        state.weeklyPlans.push(plan);
      }
    }

    function saveWeeklyPlan(options = {}) {
      if (!activeClass() || !els.weeklyPlanEditor) return false;
      const previous = state.weeklyPlans;
      const plan = collectWeeklyPlan();
      state.weeklyPlans = [...(state.weeklyPlans || [])];
      storeWeeklyPlan(plan);
      if (!saveState()) {
        state.weeklyPlans = previous;
        return false;
      }
      renderWeeklyPlanPreview(plan);
      els.weeklyPlanStatus.innerHTML = `<strong>Bu hafta kaydedildi.</strong> Son kayıt: ${escapeHtml(new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }))}.`;
      renderWeeklyPlanSaveBadge(options.automatic ? "Otomatik kaydedildi" : "Kaydedildi");
      if (options.manual) {
        clearFormSave("weeklyPlan");
        renderWeeklyPlan();
        toast("Haftalık plan kaydedildi.");
      }
      return true;
    }

    function queueWeeklyPlanSave() {
      renderWeeklyPlanSaveBadge("Kaydediliyor…");
      queueFormSave("weeklyPlan", () => saveWeeklyPlan({ automatic: true }));
    }

    function renderWeeklyPlanSaveBadge(message) {
      if (!els.weeklyPlanSaveBadge) return;
      els.weeklyPlanSaveBadge.textContent = message || (cloudSync.enabled ? "Cihaz ve bulut senkronu açık" : "Bu tarayıcıda saklanır");
    }

    function handleWeeklyPlanEditorInput(event) {
      const input = event.target.closest?.("[data-weekly-field]");
      if (input?.dataset.weeklyField === "lesson") {
        const cell = input.closest("td");
        if (cell) cell.setAttribute("style", weeklyPlanColorStyle(input.value));
      }
      queueWeeklyPlanSave();
    }

    function handleWeeklyPlanDayFocus(event) {
      const button = event.target.closest("[data-weekly-focus]");
      if (!button || button.dataset.weeklyFocus === weeklyPlanDayFocus) return;
      if (pendingFormSaves.has("weeklyPlan") && !flushFormSave("weeklyPlan")) return;
      weeklyPlanDayFocus = button.dataset.weeklyFocus;
      renderWeeklyPlan();
    }

    function setWeeklyPlanWeek(value) {
      const date = parseDateValue(value);
      if (!date) return;
      if (pendingFormSaves.has("weeklyPlan") && !flushFormSave("weeklyPlan")) return;
      weeklyPlanCursor = calendarMondayKey(date);
      renderWeeklyPlan();
    }

    function moveWeeklyPlanWeek(days) {
      const date = parseDateValue(weeklyPlanCursor) || new Date();
      date.setDate(date.getDate() + Number(days || 0));
      setWeeklyPlanWeek(dateKey(date));
    }

    function changeWeeklyPlanPeriodCount() {
      const plan = collectWeeklyPlan();
      plan.periodCount = Math.max(6, Math.min(10, Number(els.weeklyPlanPeriodCount.value) || 8));
      const resized = normalizeWeeklyPlan(plan);
      const previous = state.weeklyPlans;
      state.weeklyPlans = [...(state.weeklyPlans || [])];
      storeWeeklyPlan(resized);
      if (!saveState()) state.weeklyPlans = previous;
      renderWeeklyPlan();
    }

    function useRepeatedWeeklyPlan() {
      const exact = (state.weeklyPlans || []).find(item => item.classId === state.activeClassId && item.weekStart === weeklyPlanCursor);
      if (!exact) return;
      if (!confirm(`${weeklyPlanRangeLabel()} haftasına özel değişiklikler kaldırılsın ve önceki haftanın düzeni kullanılsın mı?`)) return;
      const previous = state.weeklyPlans;
      state.weeklyPlans = state.weeklyPlans.filter(item => item !== exact);
      if (!saveState()) state.weeklyPlans = previous;
      renderWeeklyPlan();
      toast("Bu hafta yeniden otomatik tekrar düzenine alındı.");
    }

    function weeklyPlanText(value) {
      return escapeHtml(value || "").replace(/\r?\n/g, "<br>");
    }

    function weeklyPlanDayHeaderStyle(day) {
      const palette = weeklyPlanDayPalettes[Math.max(0, weeklyPlanDays.findIndex(item => item.value === day.value))] || weeklyPlanDayPalettes[0];
      return `--day-accent:${palette.accent};--day-soft:${palette.soft}`;
    }

    function weeklyPlanPreviewMetrics(plan, selectedDays) {
      return selectedDays.reduce((totals, day) => {
        (plan.days[day.value] || []).forEach(item => {
          if (item.lesson) totals.lessons += 1;
          if (item.book) totals.books += 1;
          if (item.homework) totals.homework += 1;
          if (item.activity) totals.activities += 1;
        });
        return totals;
      }, { lessons: 0, books: 0, homework: 0, activities: 0 });
    }

    function renderWeeklyPlanPreview(inputPlan) {
      if (!els.weeklyPlanPrintSheet) return;
      const plan = normalizeWeeklyPlan(inputPlan || weeklyPlanForWeek().plan);
      const selectedDays = weeklyPlanDayFocus === "all"
        ? weeklyPlanDays
        : weeklyPlanDays.filter(day => String(day.value) === weeklyPlanDayFocus);
      const current = activeClass() || {};
      const school = state.teacher?.schoolName || "Okul adı belirtilmedi";
      const teacher = current.teacherName || state.teacher?.name || "Sınıf öğretmeni";
      const logo = state.teacher?.schoolLogo
        ? `<img src="${escapeHtml(safeImageSource(state.teacher.schoolLogo))}" alt="Okul logosu">`
        : systemLogoHtml();
      const dayTitle = selectedDays.length === 1 ? `${selectedDays[0].label} Ders Planı` : "Haftalık Ders Planı";
      const metrics = weeklyPlanPreviewMetrics(plan, selectedDays);
      els.weeklyPlanPrintSheet.className = `weekly-plan-sheet${selectedDays.length === 1 ? " is-day" : ""}`;
      els.weeklyPlanPrintSheet.innerHTML = `
        <div class="weekly-plan-sheet-ribbon" aria-hidden="true">${weeklyPlanDayPalettes.map(item => `<span style="background:${item.accent}"></span>`).join("")}</div>
        <header class="weekly-plan-sheet-header">
          <div class="weekly-plan-sheet-logo">${logo}</div>
          <div class="weekly-plan-sheet-title"><span>Haftalık Öğrenme Planı</span><h2>${escapeHtml(dayTitle)}</h2></div>
          <div class="weekly-plan-sheet-week"><span>Plan dönemi</span><strong>${escapeHtml(weeklyPlanRangeLabel(plan.weekStart))}</strong></div>
        </header>
        <div class="weekly-plan-sheet-meta">
          <div><span>Okul</span><strong>${escapeHtml(school)}</strong></div>
          <div><span>Sınıf</span><strong>${escapeHtml(classLabel(current))}</strong></div>
          <div><span>Sınıf Öğretmeni</span><strong>${escapeHtml(teacher)}</strong></div>
        </div>
        <div class="weekly-plan-sheet-summary" aria-label="Plan özeti">
          <span><b>${metrics.lessons}</b> planlı ders</span>
          <span><b>${metrics.activities}</b> çalışma</span>
          <span><b>${metrics.books}</b> kitap kaydı</span>
          <span><b>${metrics.homework}</b> ödev</span>
        </div>
        <table class="weekly-plan-print-table">
          <thead><tr><th class="weekly-plan-period-title">Ders / Saat</th>${selectedDays.map(day => `<th class="weekly-plan-day-heading" style="${weeklyPlanDayHeaderStyle(day)}">${weeklyPlanDayLabel(day, plan.weekStart)}</th>`).join("")}</tr></thead>
          <tbody>${Array.from({ length: plan.periodCount }, (_, index) => `
            <tr>
              <th class="print-period"><strong>${index + 1}. Ders</strong><small>${escapeHtml(plan.periodTimes[index] || "")}</small></th>
              ${selectedDays.map(day => weeklyPlanPrintCell(plan.days[day.value][index] || {})).join("")}
            </tr>`).join("")}
          </tbody>
        </table>
        <div class="weekly-plan-print-notes">
          <section class="weekly-plan-print-note"><h3><i aria-hidden="true"></i>Haftalık Duyurular</h3><p>${weeklyPlanText(plan.announcements) || "Bu hafta için ek duyuru bulunmuyor."}</p></section>
          <section class="weekly-plan-print-note"><h3><i aria-hidden="true"></i>Etkinlikler ve Önemli Günler</h3><p>${weeklyPlanText(plan.events) || "Bu hafta için ek etkinlik bulunmuyor."}</p></section>
        </div>
        <footer class="weekly-plan-sheet-footer"><span>${escapeHtml(classLabel(current))} · ${escapeHtml(weeklyPlanRangeLabel(plan.weekStart))}</span><span>By Kemal Öğretmen · kemalogretmenim.com.tr</span></footer>`;
    }

    function weeklyPlanPrintCell(item) {
      const hasContent = item.lesson || item.activity || item.book || item.homework;
      if (!hasContent) return `<td class="weekly-plan-print-cell" style="${weeklyPlanColorStyle("")}"></td>`;
      return `<td class="weekly-plan-print-cell" style="${weeklyPlanColorStyle(item.lesson)}">
        ${item.lesson ? `<strong>${weeklyPlanText(item.lesson)}</strong>` : ""}
        ${item.activity ? `<span><b>Çalışma:</b> ${weeklyPlanText(item.activity)}</span>` : ""}
        ${item.book ? `<span><b>Kitap:</b> ${weeklyPlanText(item.book)}</span>` : ""}
        ${item.homework ? `<span><b>Ödev:</b> ${weeklyPlanText(item.homework)}</span>` : ""}
      </td>`;
    }

    function prepareWeeklyPlanExport() {
      if (pendingFormSaves.has("weeklyPlan")) flushFormSave("weeklyPlan");
      renderWeeklyPlanPreview(weeklyPlanForWeek().plan);
      return els.weeklyPlanPrintSheet;
    }

    async function renderWeeklyPlanCanvas() {
      if (!window.html2canvas) throw new Error("Görsel dışa aktarma kütüphanesi yüklenemedi.");
      const source = prepareWeeklyPlanExport();
      const clone = source.cloneNode(true);
      const width = weeklyPlanDayFocus === "all" ? 1123 : 794;
      const iframe = document.createElement("iframe");
      iframe.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:1400px;border:0;pointer-events:none`;
      clone.style.width = `${width}px`;
      clone.style.maxWidth = "none";
      clone.style.margin = "0";
      prepareImagesForExport(clone);
      document.body.appendChild(iframe);
      try {
        const doc = iframe.contentDocument;
        const styles = Array.from(document.styleSheets).map(sheet => {
          try { return Array.from(sheet.cssRules).map(rule => rule.cssText).join("\n"); } catch { return ""; }
        }).join("\n");
        doc.open();
        doc.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${styles}</style></head><body style="margin:0;background:#fff">${clone.outerHTML}</body></html>`);
        doc.close();
        await waitForNextFrame();
        const target = doc.querySelector("#weeklyPlanPrintSheet");
        await waitForExportImages(doc.body);
        return await html2canvas(target, { scale: 2, backgroundColor: "#ffffff", allowTaint: false, useCORS: false, imageTimeout: 0, logging: false });
      } finally {
        iframe.remove();
      }
    }

    function weeklyPlanFileName(extension) {
      const day = weeklyPlanDayFocus === "all" ? "haftalik" : weeklyPlanDays.find(item => String(item.value) === weeklyPlanDayFocus)?.label || "gunluk";
      return `${safeFileName(`${activeClass()?.name || "sinif"}-${day}-plan-${weeklyPlanCursor}`)}.${extension}`;
    }

    async function downloadWeeklyPlanImage(type) {
      try {
        const canvas = await renderWeeklyPlanCanvas();
        const mime = type === "jpeg" ? "image/jpeg" : "image/png";
        const link = document.createElement("a");
        link.href = canvas.toDataURL(mime, .94);
        link.download = weeklyPlanFileName(type === "jpeg" ? "jpg" : "png");
        link.click();
        toast(`Haftalık plan ${type === "jpeg" ? "JPEG" : "PNG"} olarak kaydedildi.`);
      } catch (error) {
        console.error(error);
        toast(error.message || "Plan görseli oluşturulamadı.");
      }
    }

    async function createWeeklyPlanPdf() {
      if (!window.jspdf) throw new Error("PDF dışa aktarma kütüphanesi yüklenemedi.");
      const canvas = await renderWeeklyPlanCanvas();
      const { jsPDF } = window.jspdf;
      const orientation = weeklyPlanDayFocus === "all" ? "l" : "p";
      const pdf = new jsPDF({ orientation, unit: "mm", format: "a4", compress: true });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const scale = Math.min((pageWidth - 12) / canvas.width, (pageHeight - 12) / canvas.height);
      const width = canvas.width * scale;
      const height = canvas.height * scale;
      pdf.addImage(canvas.toDataURL("image/jpeg", .94), "JPEG", (pageWidth - width) / 2, (pageHeight - height) / 2, width, height);
      return pdf;
    }

    async function downloadWeeklyPlanPdf() {
      try {
        const pdf = await createWeeklyPlanPdf();
        pdf.save(weeklyPlanFileName("pdf"));
        toast("Haftalık plan tek sayfalık PDF olarak kaydedildi.");
      } catch (error) {
        console.error(error);
        toast(error.message || "PDF oluşturulamadı.");
      }
    }

    function weeklyPlanShareText() {
      const focus = weeklyPlanDayFocus === "all" ? "haftalık ders planı" : `${weeklyPlanDays.find(item => String(item.value) === weeklyPlanDayFocus)?.label || "günlük"} ders planı`;
      return `${classLabel(activeClass())} için ${weeklyPlanRangeLabel()} ${focus} hazırlandı.\nBy Kemal Öğretmen · kemalogretmenim.com.tr`;
    }

    function weeklyPlanRecipients() {
      const recipients = [];
      const seen = new Set();
      activeStudents().forEach(student => {
        const family = student.family || {};
        [
          [family.motherPhone, family.motherName || "Anne"],
          [family.fatherPhone, family.fatherName || "Baba"],
          [family.backupContactPhone, family.backupContactName || "Yedek iletişim"]
        ].forEach(([rawPhone, parent]) => {
          const phone = normalizeWhatsappPhone(rawPhone);
          if (!phone || seen.has(phone)) return;
          seen.add(phone);
          recipients.push({ phone, label: `${fullName(student)} · ${parent}` });
        });
      });
      return recipients;
    }

    function openWeeklyPlanShareDialog() {
      if (pendingFormSaves.has("weeklyPlan")) flushFormSave("weeklyPlan");
      const recipients = weeklyPlanRecipients();
      els.weeklyPlanRecipient.innerHTML = `<option value="">WhatsApp'ta kişi seç</option>` + recipients.map(item => `<option value="${escapeHtml(item.phone)}">${escapeHtml(item.label)}</option>`).join("");
      els.weeklyPlanShareDialog.showModal();
    }

    async function weeklyPlanPngFile() {
      const canvas = await renderWeeklyPlanCanvas();
      const blob = await canvasToBlob(canvas, "image/png", .94);
      return { blob, file: new File([blob], weeklyPlanFileName("png"), { type: "image/png" }) };
    }

    async function shareWeeklyPlanFile() {
      try {
        const { blob, file } = await weeklyPlanPngFile();
        if (navigator.canShare?.({ files: [file] }) && navigator.share) {
          await navigator.share({ title: "Haftalık Ders Planı", text: weeklyPlanShareText(), files: [file] });
          els.weeklyPlanShareDialog?.close();
          toast("Plan paylaşım menüsüne gönderildi.");
          return;
        }
        downloadBlob(blob, weeklyPlanFileName("png"));
        toast("Plan PNG olarak indirildi. Paylaşacağınız uygulamada dosyayı ekleyebilirsiniz.");
      } catch (error) {
        if (error?.name === "AbortError") return;
        console.error(error);
        toast("Paylaşım dosyası hazırlanamadı.");
      }
    }

    async function shareWeeklyPlanWhatsapp() {
      try {
        const { blob } = await weeklyPlanPngFile();
        const copied = await copyImageToClipboard(blob);
        if (!copied) downloadBlob(blob, weeklyPlanFileName("png"));
        openWhatsapp(els.weeklyPlanRecipient.value, `${weeklyPlanShareText()}\n\n${copied ? "Plan görseli panoya kopyalandı; görüşmeye yapıştırabilirsiniz." : "Plan görseli indirildi; görüşmeye dosya olarak ekleyebilirsiniz."}`);
        els.weeklyPlanShareDialog?.close();
        toast(copied ? "Plan panoya kopyalandı ve WhatsApp açıldı." : "Plan indirildi ve WhatsApp açıldı.");
      } catch (error) {
        console.error(error);
        toast("WhatsApp paylaşımı hazırlanamadı.");
      }
    }

    async function emailWeeklyPlan() {
      try {
        const pdf = await createWeeklyPlanPdf();
        const blob = pdf.output("blob");
        downloadBlob(blob, weeklyPlanFileName("pdf"));
        const subject = encodeURIComponent(`${classLabel(activeClass())} · Haftalık Ders Planı`);
        const body = encodeURIComponent(`${weeklyPlanShareText()}\n\nPDF dosyası bilgisayarınıza indirildi. E-postaya ekleyerek gönderebilirsiniz.`);
        window.open(`mailto:?subject=${subject}&body=${body}`, "_blank");
        toast("PDF indirildi ve e-posta taslağı açıldı.");
      } catch (error) {
        console.error(error);
        toast("E-posta dosyası hazırlanamadı.");
      }
    }

    function printWeeklyPlan() {
      prepareWeeklyPlanExport();
      document.body.classList.add("weekly-plan-printing");
      const cleanup = () => document.body.classList.remove("weekly-plan-printing");
      window.addEventListener("afterprint", cleanup, { once: true });
      window.print();
      setTimeout(cleanup, 1500);
    }

    function renderTopClock() {
      if (!els.topClockTime || !els.topClockDate) return;
      const now = new Date();
      const time = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
      const date = now.toLocaleDateString("tr-TR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric"
      });
      els.topClockTime.textContent = time;
      els.topClockDate.textContent = date;
      const morning = document.getElementById('agendaMorningTime');
      if (morning) { morning.textContent = time; document.getElementById('agendaMorningDate').textContent = date; }
    }

    function startClock() {
      if (clockTimer) return;
      clockTimer = setInterval(() => {
        renderTopClock(); checkAutomaticLessonWeek();
        if (today() !== lastDashboardDay) renderDashboard();
        if (document.body.dataset.agendaView === 'dashboardView') void refreshAgendaWeather();
      }, 30000);
      window.addEventListener('focus', checkAutomaticLessonWeek);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) checkAutomaticLessonWeek(); });
    }

    function calendarMondayKey(date) {
      const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      return dateKey(monday);
    }

    function checkAutomaticLessonWeek() {
      const monday = calendarMondayKey(new Date());
      if (state.lessonPlannerAutomaticWeek === monday) return;
      state.lessonPlannerAutomaticWeek = monday;
      setLessonPlannerFocusDate(today());
    }

    function renderLessonPlannerFocus(info = "") {
      const focusDate = isDateKey(state.lessonPlannerFocusDate) ? state.lessonPlannerFocusDate : today();
      state.lessonPlannerFocusDate = focusDate;
      if (els.lessonPlannerFocusDate) els.lessonPlannerFocusDate.value = focusDate;
      if (els.lessonPlannerFocusInfo) {
        els.lessonPlannerFocusInfo.textContent = info || `${formatDate(focusDate)} haftası`;
      }
    }

    function setLessonPlannerFocusDate(value, options = {}) {
      if (!isDateKey(value)) {
        toast("Ders programı için geçerli bir tarih seçin.");
        renderLessonPlannerFocus();
        return;
      }
      state.lessonPlannerFocusDate = value;
      if (!options.skipSave) saveState();
      renderLessonPlannerFocus();
      syncLessonPlannerFrame();
    }

    function shiftLessonPlannerFocus(dayDelta) {
      const base = parseDateValue(state.lessonPlannerFocusDate) || new Date();
      base.setDate(base.getDate() + dayDelta);
      setLessonPlannerFocusDate(dateKey(base));
    }

    function syncLessonPlannerFrame() {
      if (!els.lessonPlannerFrame?.contentWindow) return;
      const focusDate = isDateKey(state.lessonPlannerFocusDate) ? state.lessonPlannerFocusDate : today();
      const activityPath = document.documentElement.dataset.kemalActivityPath || "";
      const plannerTab = new URLSearchParams(activityPath.split("?")[1] || "").get("plannerTab");
      els.lessonPlannerFrame.contentWindow.postMessage({
        type: "kemal-ajanda-focus-week",
        date: focusDate,
        ...(["tab-program", "tab-plan", "tab-yukle", "tab-tatil"].includes(plannerTab) ? { plannerTab } : {})
      }, window.location.origin === 'null' ? '*' : window.location.origin);
      els.lessonPlannerFrame.contentWindow.postMessage({type:'kemal-ajanda-measure'},window.location.origin === 'null' ? '*' : window.location.origin);
    }

    function handleLessonPlannerMessage(event) {
      if (!agendaSessionCurrent()) return;
      if (event.source !== els.lessonPlannerFrame?.contentWindow || event.origin !== window.location.origin) return;
      const data = event.data || {};
      if(data.type==='kemal-lesson-planner-height') {
        if(typeof data.height==='number' && Number.isFinite(data.height) && data.height>=100 && data.height<=20000) els.lessonPlannerFrame.style.height=`${Math.max(420,Math.ceil(data.height))}px`;
        return;
      }
      if (data.type === "kemal-lesson-planner-save-failed" && Array.isArray(data.plannerState?.siniflar)) {
        if (!failedPlannerBackup) toast("Ders planı kaydedilemedi. Ajandadaki uyarıdan JSON yedeğini indirin.");
        failedPlannerBackup = data.plannerState;
        renderCloudSyncStatus();
        return;
      }
      if (data.type === "kemal-lesson-planner-data-changed") {
        failedPlannerBackup = null;
        saveState();
        renderCalendar();
        renderDashboard();
        return;
      }
      if (data.type !== "kemal-lesson-planner-week-changed") return;
      if (isDateKey(data.focusDate)) {
        state.lessonPlannerFocusDate = data.focusDate;
        saveState();
      }
      const parts = [
        data.week ? `${data.week}. hafta` : "",
        data.range || "",
        data.focusDate ? `${formatDate(data.focusDate)} odaklı` : ""
      ].filter(Boolean);
      renderLessonPlannerFocus(parts.slice(0,2).join(' · '));
    }

    function scheduleCellHtml(items) {
      return items.sort((a, b) => String(a.time || "").localeCompare(String(b.time || ""))).map((item) => lessonChipHtml(item, true)).join("");
    }

    function lessonChipHtml(item, deletable) {
      return `
        <div class="lesson-chip" style="background:${scheduleColor(item.color)}">
          <strong>${escapeHtml(item.lesson)}</strong>
          <small>${escapeHtml([item.time, item.group, item.room].filter(Boolean).join(" · ") || `${item.period}. ders`)}</small>
          ${item.note ? `<small>${escapeHtml(item.note)}</small>` : ""}
          ${deletable ? `<button class="mini-delete" data-delete-schedule="${escapeHtml(item.id)}">Sil</button>` : ""}
        </div>
      `;
    }

    function scheduleColor(color) {
      return {
        sky: "#dbeeff",
        mint: "#dff5ea",
        sun: "#fff1bf",
        rose: "#ffdce6",
        lavender: "#ece4ff"
      }[color] || "#dbeeff";
    }

    function deleteScheduleItem(id) {
      state.scheduleItems = (state.scheduleItems || []).filter((item) => item.id !== id);
      saveState();
      renderSchedule();
      toast("Ders programı kaydı silindi.");
    }

    function activeCalendarEvents() {
      return (state.calendarEvents || [])
        .filter((item) => item.classId === state.activeClassId)
        .sort(sortCalendarEvents);
    }

    function selectCalendarDate(value) {
      const date = parseDateValue(value) || new Date();
      selectedCalendarDate = dateKey(date);
      calendarCursor = new Date(date.getFullYear(), date.getMonth(), 1);
      renderCalendar();
    }

    function moveCalendarMonth(delta) {
      if(calendarViewMode==='week') {
        const selected=parseDateValue(selectedCalendarDate) || new Date();selected.setDate(selected.getDate()+delta*7);selectCalendarDate(dateKey(selected));return;
      }
      calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + delta, 1);
      const selected = parseDateValue(selectedCalendarDate);
      if (!selected || selected.getFullYear() !== calendarCursor.getFullYear() || selected.getMonth() !== calendarCursor.getMonth()) {
        selectedCalendarDate = dateKey(calendarCursor);
      }
      renderCalendar();
    }

    function goTodayCalendar() {
      selectCalendarDate(today());
    }

    function renderCalendar() {
      if (!els.calendarGrid) return;
      const cursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth(), 1);
      const selectedDate = parseDateValue(selectedCalendarDate) || new Date();
      selectedCalendarDate = dateKey(selectedDate);
      if (!calendarDraftId && !pendingFormSaves.has("calendar")) els.calendarEventDate.value = selectedCalendarDate;
      const weekly=calendarViewMode==='week';
      document.querySelectorAll('[data-calendar-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.calendarMode===calendarViewMode)));
      els.prevCalendarMonthBtn.setAttribute('aria-label',weekly?'Önceki hafta':'Önceki ay');
      els.nextCalendarMonthBtn.setAttribute('aria-label',weekly?'Sonraki hafta':'Sonraki ay');

      const weekdays = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
      const firstDayOffset = (cursor.getDay() + 6) % 7;
      const start = weekly ? parseDateValue(calendarMondayKey(selectedDate)) : new Date(cursor.getFullYear(), cursor.getMonth(), 1 - firstDayOffset);
      const end=new Date(start.getFullYear(),start.getMonth(),start.getDate()+6);
      els.calendarTitle.textContent = weekly ? `${start.toLocaleDateString('tr-TR',{day:'numeric',month:'short'})} – ${end.toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'})}` : cursor.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
      els.calendarGrid.classList.toggle('calendar-week-board',weekly);
      const cells = [];
      for (let i = 0; i < (weekly?7:42); i += 1) {
        const cellDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const key = dateKey(cellDate);
        const dayEvents = [...calendarEventsForDate(key), ...birthdayEventsForDate(key)].sort(sortCalendarEvents);
        const visible = dayEvents.slice(0,weekly?4:3);
        const classes = [
          "calendar-day",
          !weekly && cellDate.getMonth() !== cursor.getMonth() ? "muted" : "",
          key === today() ? "today" : "",
          key === selectedCalendarDate ? "selected" : ""
        ].filter(Boolean).join(" ");
        if(weekly) {
          cells.push(`<section class="${classes} calendar-week-column" data-week-date="${key}"><button class="calendar-week-heading" data-calendar-date="${key}" aria-pressed="${key===selectedCalendarDate}"><span>${weekdays[i]}</span><strong>${cellDate.getDate()}</strong></button><div class="calendar-week-notes">${visible.map(event=>`<button class="agenda-sticky event-${calendarNoteType(event.type)}" data-calendar-note-date="${key}" aria-label="${escapeHtml(event.title)} — ${formatDate(key)}"><small>${escapeHtml(event.time || calendarEventLabel(event.type))}</small><strong>${escapeHtml(event.title)}</strong>${event.note?`<p>${escapeHtml(event.note)}</p>`:''}</button>`).join('')}${dayEvents.length>visible.length?`<button class="calendar-more" data-calendar-note-date="${key}">+${dayEvents.length-visible.length} kayıt daha</button>`:''}${!dayEvents.length?`<button class="calendar-empty-add" data-add-note-date="${key}" aria-label="${formatDate(key)} için not ekle">+</button>`:''}</div></section>`);
          continue;
        }
        cells.push(`
          <div class="${classes}" data-calendar-date="${key}" role="button" tabindex="0" aria-label="${formatDate(key)}">
            <span class="calendar-day-number">${cellDate.getDate()}</span>
            ${visible.map((event) => `
              <span class="calendar-pill event-${escapeHtml(event.type || "note")}">${calendarEventIcon(event.type)} ${escapeHtml(event.title)}</span>
            `).join("")}
            ${dayEvents.length > visible.length ? `<span class="calendar-pill">+${dayEvents.length - visible.length} kayıt</span>` : ""}
          </div>
        `);
      }
      els.calendarGrid.innerHTML = (weekly?'':weekdays.map((day) => `<div class="calendar-weekday">${day}</div>`).join("")) + cells.join("");
      els.calendarGrid.querySelectorAll('[data-calendar-note-date]').forEach(button=>button.addEventListener('click',()=>{
        selectCalendarDate(button.dataset.calendarNoteDate);document.getElementById('selectedDayPanel')?.scrollIntoView({behavior:'smooth',block:'start'});
      }));
      els.calendarGrid.querySelectorAll('[data-add-note-date]').forEach(button=>button.addEventListener('click',()=>openCalendarComposer(button.dataset.addNoteDate)));
      els.calendarGrid.querySelectorAll("[data-calendar-date]").forEach((day) => {
        day.addEventListener("click", () => {
          selectedCalendarDate = day.dataset.calendarDate;
          renderCalendar();
          els.calendarGrid.querySelector(`[data-calendar-date="${selectedCalendarDate}"]`)?.focus({preventScroll:true});
        });
        day.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            selectedCalendarDate = day.dataset.calendarDate;
            renderCalendar();
          }
        });
      });
      renderSelectedDayEvents();
    }

    function calendarEventsForDate(value) {
      const key = typeof value === "string" ? value : dateKey(value);
      return [...activeCalendarEvents().filter((event) => event.date === key), ...holidayEventsForDate(key)];
    }

    function holidayEventsForDate(key) {
      const tools = window.KemalAgendaHolidays;
      if (!tools || !tools.validDate(key)) return [];
      let raw;
      try { raw = agendaStorage.getItem(LESSON_PLANNER_STORE_KEY); } catch { raw = null; }
      if (raw !== holidayPlannerCache.raw) {
        let planner;
        try { planner = JSON.parse(raw); } catch { planner = null; }
        holidayPlannerCache = { raw, planner: planner && typeof planner === 'object' && !Array.isArray(planner) ? planner : { tatiller: [] }, years: new Set() };
      }
      const year = Number(key.slice(0, 4));
      if (!holidayPlannerCache.years.has(year)) {
        tools.ensure(holidayPlannerCache.planner, [year - 1, year, year + 1]);
        holidayPlannerCache.years.add(year);
      }
      return tools.matching(holidayPlannerCache.planner, key).map((item, index) => ({
        id: `holiday_${item.officialId || index}_${key}`, synthetic: true, date: key,
        type: 'holiday', title: item.name + (item.period === 'afternoon' ? ' · Yarım gün' : ''),
        time: item.period === 'afternoon' ? '13:00' : '',
        note: item.customized || !tools.isOfficial(item) ? 'Öğretmen tarafından düzenlenen tatil' : 'Türkiye resmî tatil takvimi'
      }));
    }

    function openHolidayManager() {
      showView('scheduleView');
      els.lessonPlannerFrame?.contentWindow?.postMessage({
        type: 'kemal-ajanda-focus-week', date: selectedCalendarDate, plannerTab: 'tab-tatil'
      }, window.location.origin === 'null' ? '*' : window.location.origin);
    }

    function birthdayEventsForDate(value) {
      const key = typeof value === "string" ? value : dateKey(value);
      const date = parseDateValue(key);
      if (!date) return [];
      const [, month, day] = key.split("-");
      return activeStudents()
        .filter((student) => {
          const parts = String(student.birthDate || "").split("-");
          return parts.length === 3 && parts[1] === month && parts[2] === day;
        })
        .map((student) => {
          const birthYear = Number(String(student.birthDate || "").split("-")[0]);
          const age = Number.isFinite(birthYear) ? date.getFullYear() - birthYear : null;
          return {
            id: `birthday_${student.id}_${key}`,
            synthetic: true,
            classId: student.classId,
            studentId: student.id,
            date: key,
            time: "08:30",
            type: "birthday",
            title: `${fullName(student)} doğum günü${age && age > 0 ? ` (${age} yaş)` : ""}`,
            note: student.schoolNo ? `Okul No: ${student.schoolNo}` : "Öğrenci doğum günü"
          };
        });
    }

    function renderSelectedDayEvents() {
      const events = [...calendarEventsForDate(selectedCalendarDate), ...birthdayEventsForDate(selectedCalendarDate)].sort(sortCalendarEvents);
      if(els.selectedDayTitle)els.selectedDayTitle.textContent = (parseDateValue(selectedCalendarDate) || new Date()).toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'});
      if(els.calendarSelectedCount)els.calendarSelectedCount.textContent = `${events.length} kayıt`;
      els.selectedDayEvents.innerHTML = events.length ? events.map((event) => `
        <article class="calendar-event agenda-sticky event-${calendarNoteType(event.type)} ${isReminderDue(event) ? "reminder-due" : ""}">
          <strong>${calendarEventIcon(event.type)} ${escapeHtml(event.title)}</strong>
          <small>${escapeHtml([event.time, calendarEventLabel(event.type), reminderLabel(event.reminder)].filter(Boolean).join(" · "))}</small>
          ${event.note ? `<small>${escapeHtml(event.note)}</small>` : ""}
          ${event.synthetic ? "" : `<button class="mini-delete" data-delete-calendar="${escapeHtml(event.id)}">Sil</button>`}
        </article>
      `).join("") : `<div class="empty">${formatDate(selectedCalendarDate)} için ajanda kaydı yok.</div>`;
      els.selectedDayEvents.querySelectorAll("[data-delete-calendar]").forEach((button) => {
        button.addEventListener("click", () => deleteCalendarEvent(button.dataset.deleteCalendar));
      });
    }

    function calendarNoteType(type) {
      return ['exam','meb','holiday','reminder','meeting','birthday','special'].includes(type)?type:'note';
    }

    function openCalendarComposer(date) {
      if (!flushFormSave("calendar")) return;
      clearCalendarForm(false);
      selectCalendarDate(date);
      if(els.calendarComposer)els.calendarComposer.open=true;
      els.calendarEventTitle?.focus();
      els.calendarComposer?.scrollIntoView({behavior:'smooth',block:'center'});
    }

    function saveCalendarEvent(options = {}) {
      const title = els.calendarEventTitle.value.trim();
      if (!title) {
        if (!options.automatic) toast("Takvim kaydı için başlık yazın.");
        return !els.calendarEventNote.value.trim() && !calendarDraftId;
      }
      const date = els.calendarEventDate.value || selectedCalendarDate || today();
      const previous = state.calendarEvents || [];
      const existing = previous.find(item => item.id === calendarDraftId);
      const event = {
        id: existing?.id || uid("calendar"),
        classId: state.activeClassId,
        date,
        type: els.calendarEventType.value || "note",
        time: els.calendarEventTime.value,
        title,
        reminder: els.calendarReminder.value,
        note: els.calendarEventNote.value.trim(),
        remindedAt: existing?.remindedAt || "",
        createdAt: existing?.createdAt || new Date().toISOString()
      };
      if (!existing || JSON.stringify(event) !== JSON.stringify(existing)) {
        state.calendarEvents = existing ? previous.map(item => item === existing ? event : item) : [...previous, event];
        if (!saveState()) { state.calendarEvents = previous; return false; }
      }
      calendarDraftId = event.id;
      selectedCalendarDate = date;
      calendarCursor = parseDateValue(date) || calendarCursor;
      calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth(), 1);
      if (!options.automatic) clearCalendarForm(false);
      renderCalendar();
      return true;
    }

    function clearCalendarForm(resetDate = true) {
      clearFormSave("calendar");
      calendarDraftId = null;
      if (resetDate) els.calendarEventDate.value = selectedCalendarDate || today();
      els.calendarEventType.value = "note";
      els.calendarEventTime.value = "";
      els.calendarEventTitle.value = "";
      els.calendarReminder.value = "";
      els.calendarEventNote.value = "";
    }

    function deleteCalendarEvent(id) {
      const event = (state.calendarEvents || []).find((item) => item.id === id);
      if (!event || !confirm(`${event.title} takvim kaydı silinsin mi?`)) return;
      const previous = state.calendarEvents;
      state.calendarEvents = (state.calendarEvents || []).filter((item) => item.id !== id);
      if (!saveState()) { state.calendarEvents = previous; return; }
      if (calendarDraftId === id) clearCalendarForm();
      renderCalendar();
      toast("Takvim kaydı silindi.");
    }

    function requestNotificationPermission() {
      if (!("Notification" in window)) {
        toast("Bu tarayıcı bildirim iznini desteklemiyor.");
        return;
      }
      if (Notification.permission === "granted") {
        toast("Bildirim izni zaten açık.");
        return;
      }
      Notification.requestPermission().then((permission) => {
        toast(permission === "granted" ? "Bildirim izni açıldı." : "Bildirim izni verilmedi; hatırlatıcılar uygulama içinde gösterilir.");
      });
    }

    function checkDueReminders() {
      const now = new Date();
      let changed = false;
      (state.calendarEvents || []).forEach((event) => {
        if (!event.reminder || event.remindedAt) return;
        const reminder = reminderDateTime(event);
        const eventTime = calendarEventDateTime(event);
        if (!reminder || !eventTime) return;
        const stillRelevant = eventTime.getTime() >= now.getTime() - 24 * 60 * 60 * 1000;
        if (reminder.getTime() <= now.getTime() && stillRelevant) {
          event.remindedAt = now.toISOString();
          changed = true;
          notifyReminder(`${calendarEventIcon(event.type)} ${event.title}`, `${formatDate(event.date)} ${event.time || ""}`.trim());
        }
      });

      if (changed) saveState();
      checkBirthdayPopups(now);
    }

    function checkBirthdayPopups(now = new Date()) {
      if (!els.birthdayDialog || els.birthdayDialog.open) return;
      const popups = dueBirthdayPopups(now);
      if (!popups.length) return;
      activeBirthdayPopups = popups;
      els.birthdayPopupBody.innerHTML = popups.map((item) => birthdayPopupCard(item)).join("");
      try {
        els.birthdayDialog.showModal();
      } catch (error) {
        els.birthdayDialog.show();
      }
      const first = popups[0];
      notifyReminder(first.phase === "today" ? "🎂 Doğum günü bugün" : "🎂 Doğum günü yarın", popups.map((item) => fullName(item.student)).join(", "));
    }

    function dueBirthdayPopups(now) {
      state.birthdayReminderLog = state.birthdayReminderLog || {};
      state.birthdaySnoozeLog = state.birthdaySnoozeLog || {};
      const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const tomorrowDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + 1);
      const windows = [
        { phase: "today", date: todayDate, label: "Bugün doğum günü" },
        { phase: "before", date: tomorrowDate, label: "Yarın doğum günü" }
      ];
      return state.students.flatMap((student) => {
        if (!student.birthDate) return [];
        return windows
          .filter((windowInfo) => birthDateMatches(student.birthDate, dateKey(windowInfo.date)))
          .map((windowInfo) => {
            const key = birthdayPopupKey(student, windowInfo.phase, windowInfo.date);
            const snoozeUntil = state.birthdaySnoozeLog[key] ? new Date(state.birthdaySnoozeLog[key]) : null;
            return {
              key,
              student,
              phase: windowInfo.phase,
              date: dateKey(windowInfo.date),
              label: windowInfo.label,
              age: birthdayAge(student.birthDate, windowInfo.date),
              snoozed: snoozeUntil && snoozeUntil.getTime() > now.getTime()
            };
          })
          .filter((item) => !state.birthdayReminderLog[item.key] && !item.snoozed);
      });
    }

    function birthdayPopupCard(item) {
      const student = item.student;
      const classInfo = state.classes.find((classItem) => classItem.id === student.classId);
      const family = student.family || {};
      const detailLines = [
        classInfo ? `${classInfo.name} · ${classInfo.year || ""}` : "",
        student.schoolNo ? `Okul No: ${student.schoolNo}` : "",
        item.age ? `${item.age} yaşına giriyor` : "",
        family.motherName ? `Anne: ${family.motherName}` : "",
        family.fatherName ? `Baba: ${family.fatherName}` : "",
        student.healthStatus ? `Sağlık: ${student.healthStatus}` : ""
      ].filter(Boolean);
      return `
        <div class="birthday-card">
          <div class="avatar">${avatarHtml(student)}</div>
          <div>
            <span class="badge ${item.phase === "today" ? "red" : "gold"}">${escapeHtml(item.label)}</span>
            <h4>${escapeHtml(fullName(student))}</h4>
            <p>${escapeHtml(formatDate(item.date))}</p>
            <p>${escapeHtml(detailLines.join(" · "))}</p>
          </div>
        </div>
      `;
    }

    function closeBirthdayDialog() {
      snoozeBirthdayPopups(60);
      els.birthdayDialog.close();
    }

    function markBirthdayPopupSeen() {
      state.birthdayReminderLog = state.birthdayReminderLog || {};
      activeBirthdayPopups.forEach((item) => {
        state.birthdayReminderLog[item.key] = new Date().toISOString();
      });
      saveState();
      activeBirthdayPopups = [];
      els.birthdayDialog.close();
    }

    function snoozeBirthdayPopups(minutes) {
      state.birthdaySnoozeLog = state.birthdaySnoozeLog || {};
      const until = new Date(Date.now() + minutes * 60 * 1000).toISOString();
      activeBirthdayPopups.forEach((item) => {
        state.birthdaySnoozeLog[item.key] = until;
      });
      saveState();
      activeBirthdayPopups = [];
    }

    function birthdayPopupKey(student, phase, date) {
      return `${date.getFullYear()}_${student.id}_${phase}`;
    }

    function birthdayAge(birthDate, targetDate) {
      const parts = String(birthDate || "").split("-").map(Number);
      if (parts.length !== 3 || !Number.isFinite(parts[0])) return null;
      const age = targetDate.getFullYear() - parts[0];
      return age > 0 ? age : null;
    }

    function calendarEventIcon(type) {
      return {
        birthday: "🎂",
        exam: "📊",
        meb: "🇹🇷",
        holiday: "🇹🇷",
        meeting: "☎️",
        reminder: "🔔",
        special: "⭐",
        note: "📝"
      }[type] || "📝";
    }

    function calendarEventLabel(type) {
      return {
        birthday: "Doğum günü",
        exam: "Sınav / ölçme",
        meb: "MEB akademik takvim",
        holiday: "Resmî / özel tatil",
        meeting: "Görüşme",
        reminder: "Hatırlatıcı",
        special: "Önemli gün",
        note: "Ajanda notu"
      }[type] || "Ajanda notu";
    }

    function reminderLabel(value) {
      return {
        atTime: "Tam zamanında",
        "1h": "1 saat önce",
        "1d": "1 gün önce",
        "1w": "1 hafta önce"
      }[value] || "";
    }

    function sortCalendarEvents(a, b) {
      return `${a.date || ""} ${a.time || "99:99"} ${a.title || ""}`.localeCompare(`${b.date || ""} ${b.time || "99:99"} ${b.title || ""}`, "tr");
    }

    function reminderDateTime(event) {
      const base = calendarEventDateTime(event);
      if (!base) return null;
      const offset = {
        atTime: 0,
        "1h": 60 * 60 * 1000,
        "1d": 24 * 60 * 60 * 1000,
        "1w": 7 * 24 * 60 * 60 * 1000
      }[event.reminder];
      if (offset === undefined) return null;
      return new Date(base.getTime() - offset);
    }

    function calendarEventDateTime(event) {
      const date = parseDateValue(event.date);
      if (!date) return null;
      const [hour, minute] = String(event.time || "09:00").split(":").map(Number);
      date.setHours(Number.isFinite(hour) ? hour : 9, Number.isFinite(minute) ? minute : 0, 0, 0);
      return date;
    }

    function isReminderDue(event) {
      const reminder = reminderDateTime(event);
      return !!reminder && !event.remindedAt && reminder.getTime() <= Date.now();
    }

    function notifyReminder(title, body) {
      toast(body ? `${title} · ${body}` : title);
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(title, { body });
        } catch (error) {
          console.warn(error);
        }
      }
    }

    function parseDateValue(value) {
      const parts = String(value || "").split("-").map(Number);
      if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return null;
      const date = new Date(parts[0], parts[1] - 1, parts[2]);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    function dateKey(value) {
      const date = value instanceof Date ? value : parseDateValue(value);
      const validDate = date && !Number.isNaN(date.getTime()) ? date : new Date();
      return `${validDate.getFullYear()}-${String(validDate.getMonth() + 1).padStart(2, "0")}-${String(validDate.getDate()).padStart(2, "0")}`;
    }

    function isDateKey(value) {
      return /^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) && !!parseDateValue(value);
    }

    function birthDateMatches(birthDate, targetDate) {
      const birthParts = String(birthDate || "").split("-");
      const targetParts = String(targetDate || "").split("-");
      return birthParts.length === 3 && targetParts.length === 3 && birthParts[1] === targetParts[1] && birthParts[2] === targetParts[2];
    }

    function renderReportSelectors() {
      const students = activeStudents();
      const currentStudent = els.reportStudent.value;
      const currentExam = els.reportExam.value;
      const chosenExams = new Set(Array.from(els.reportExamPicker.querySelectorAll('input:checked')).map(input => input.value));
      const studentOptions = students.map((student) => (
        `<option value="${escapeHtml(student.id)}">${escapeHtml(fullName(student))}${student.schoolNo ? ` · ${escapeHtml(String(student.schoolNo))}` : ""}</option>`
      )).join("");
      els.reportStudent.innerHTML = studentOptions + `<option value="__all__">Tüm sınıfın karneleri</option>`;
      if (currentStudent === '__all__' || students.some(student => student.id === currentStudent)) els.reportStudent.value = currentStudent;
      els.summaryStudent.innerHTML = studentOptions;
      els.meetingReportStudent.innerHTML = `<option value="__all__">Tüm öğrenciler</option>${studentOptions}`;

      const exams = activeExams();
      const currentRankingExam = els.rankingExam?.value || "";
      els.reportExam.innerHTML = `<option value="__all__">Tüm sınavlar</option><option value="__trials__">Genel denemeler</option><option value="__selected__">Seçtiğim sınavlar</option>` +
        Object.entries(examCategories).filter(([key]) => key !== 'general' && exams.some(exam => examCategory(exam) === key))
          .map(([key, label]) => `<option value="category:${key}">${label}</option>`).join('') + exams.map((exam) => (
        `<option value="${escapeHtml(exam.id)}">${escapeHtml(exam.name)} · ${formatDate(exam.date)} · ${examCategories[examCategory(exam)]}</option>`
      )).join("");
      if (Array.from(els.reportExam.options).some(option => option.value === currentExam)) els.reportExam.value = currentExam;
      els.reportExamPicker.innerHTML = exams.map(exam => `<label class="check-chip"><input type="checkbox" value="${escapeHtml(exam.id)}" ${chosenExams.has(exam.id) ? 'checked' : ''}>${escapeHtml(exam.name)} · ${formatDate(exam.date)}</label>`).join('') || '<span>Sınav yok</span>';
      els.reportExamPicker.querySelectorAll('input').forEach(input => input.addEventListener('change', () => { updateSubjectPicker(); buildReport(); }));
      const rankedExams = exams.filter(exam => examCategory(exam) !== 'individual');
      els.rankingExam.innerHTML = rankedExams.map((exam) => (
        `<option value="${escapeHtml(exam.id)}">${escapeHtml(exam.name)} · ${formatDate(exam.date)}</option>`
      )).join("") || `<option value="">Sınav yok</option>`;
      els.rankingExam.insertAdjacentHTML('beforeend', `<option value="${AVERAGE_RANKING}">Genel denemelerin ortalaması</option>`);
      if (currentRankingExam === AVERAGE_RANKING || rankedExams.some(exam => exam.id === currentRankingExam)) els.rankingExam.value = currentRankingExam;
      renderSummaryPickers();
      renderMeetingPicker();
      renderRankingFilters();
      renderItemAnalysisSelect();
    }

    function itemAnalysisExams() {
      return activeExams().filter(exam => exam.answerSheet?.keys && examCategory(exam) !== 'individual');
    }

    function renderItemAnalysisSelect() {
      const select = document.getElementById('itemAnalysisExam');
      if (!select) return;
      const current = select.value;
      const exams = itemAnalysisExams();
      select.innerHTML = exams.map(exam => `<option value="${escapeHtml(exam.id)}">${escapeHtml(exam.name)} · ${formatDate(exam.date)}</option>`).join('') || '<option value="">Optik girişli sınav yok</option>';
      if (exams.some(exam => exam.id === current)) select.value = current;
      if (!select.dataset.bound) { select.dataset.bound = '1'; select.addEventListener('change', buildReport); }
    }

    const percentText = value => Number.isFinite(value) ? `%${Math.round(value * 100)}` : '—';
    const scoreBand = value => !Number.isFinite(value) ? '' : value >= .7 ? 'band-high' : value >= .5 ? 'band-mid' : 'band-low';

    // Soru (madde) analizi ve isteğe bağlı kazanım tablosu: yalnızca optik (cevap anahtarlı) sınavlarda soru bazında veri vardır.
    function buildItemAnalysisReport() {
      const analysisApi = window.KemalSinavAnaliz;
      const exams = itemAnalysisExams();
      const exam = exams.find(item => item.id === document.getElementById('itemAnalysisExam')?.value) || exams[0];
      els.reportCard.className = 'report-card official-report';
      if (!analysisApi || !exam) {
        els.reportCard.innerHTML = '<div class="empty">Soru analizi, <strong>Optik Form (cevap anahtarı ve öğrenci şıkları)</strong> ile girilen sınavlarda çalışır. Doğru/Yanlış/Boş sayısıyla girilen ya da Excel\'den aktarılan sınavlarda soru bazında bilgi olmadığı için bu rapor oluşturulamaz.</div>';
        return;
      }
      const students = new Map(activeStudents().map(student => [student.id, student]));
      const sheet = { ...exam.answerSheet, answers: Object.fromEntries(Object.entries(exam.answerSheet.answers || {}).filter(([id]) => students.has(id))) };
      const scores = Object.fromEntries(Object.entries(exam.results || {}).map(([id, result]) => [id, result?.total?.percent]));
      const data = analysisApi.examAnalysis(sheet, scores);
      if (!data || !data.n) {
        els.reportCard.innerHTML = '<div class="empty">Bu sınavda henüz optiği girilmiş öğrenci yok.</div>';
        return;
      }
      const questions = data.subjects.flatMap(subject => subject.questions);
      const meanP = average(questions.map(q => q.p).filter(Number.isFinite));
      const hard = questions.filter(q => Number.isFinite(q.p) && q.n >= 5 && q.p < .5);
      const flagText = { anahtar: 'Cevap anahtarını kontrol edin', zor: 'Çok zor', kolay: 'Çok kolay', celdirici: 'Güçlü çeldirici', ayirt: 'Ayırt ediciliği düşük' };
      const alerts = [
        ...data.keyCheck.map(q => `<li class="alert-key"><strong>${escapeHtml(q.subject)} ${q.number}. soru:</strong> başarılı öğrenciler bu soruyu daha çok yanlış yapmış (ayırt edicilik ${String(q.r).replace('.', ',')}). Cevap anahtarını ya da sorunun ifadesini kontrol edin.</li>`),
        ...data.hardest.filter(q => q.p < .5).map(q => `<li><strong>${escapeHtml(q.subject)} ${q.number}. soru${q.topic ? ` (${escapeHtml(q.topic)})` : ''}:</strong> sınıfın yalnızca ${percentText(q.p)} kadarı doğru yaptı${q.distractor && q.distractor.count / q.n >= .3 ? `; öğrencilerin çoğu ${q.distractor.letter} şıkkını seçti, ortak bir yanılgı olabilir` : ''}. Derste kısa bir tekrar önerilir.</li>`)
      ];
      const subjectHtml = data.subjects.map(subject => {
        const topicTable = subject.topics.length ? `<h4>Kazanım / konu başarısı</h4>
          <table class="report-table item-topic-table"><thead><tr><th scope="col">Kazanım / konu</th><th scope="col">Sorular</th><th scope="col">D / Y / B</th><th scope="col">Sınıf başarısı</th></tr></thead><tbody>
          ${subject.topics.map(topic => `<tr${topic.untagged ? ' class="item-untagged"' : ''}><td>${escapeHtml(topic.name)}</td><td>${topic.questions.join(', ')}</td><td>${topic.d} / ${topic.y} / ${topic.b}</td>
            <td><span class="item-bar ${scoreBand(topic.percent / 100)}"><i style="width:${Math.max(0, Math.min(100, topic.percent || 0))}%"></i></span> <strong>%${formatNumber(topic.percent)}</strong></td></tr>`).join('')}
          </tbody></table>` : '';
        const showTopic = subject.hasTopics;
        const rows = subject.questions.map(q => `<tr class="${q.flags.includes('anahtar') ? 'item-flag-key' : ''}">
          <td><strong>${q.number}</strong></td>${showTopic ? `<td>${escapeHtml(q.topic || '—')}</td>` : ''}<td>${escapeHtml(q.key)}</td>
          <td><span class="item-bar ${scoreBand(q.p)}"><i style="width:${Math.round((q.p || 0) * 100)}%"></i></span> ${percentText(q.p)}</td>
          <td>${escapeHtml(analysisApi.difficultyLabel(q.p))}</td>
          <td>${Number.isFinite(q.r) ? `${String(q.r).replace('.', ',')} · ${escapeHtml(analysisApi.discriminationLabel(q.r))}` : '—'}</td>
          <td class="item-choices">${Object.entries(q.choices).map(([letter, count]) => `<span class="${letter === q.key ? 'is-key' : ''}">${letter} ${count}</span>`).join('')}<span>Boş ${q.b}</span></td>
          <td>${q.flags.map(flag => `<span class="badge ${flag === 'anahtar' ? 'red' : flag === 'kolay' ? 'green' : 'gold'}">${escapeHtml(flagText[flag] || flag)}</span>`).join(' ')}</td></tr>`).join('');
        const heat = subject.topics.length && subject.topics.length <= 12 ? studentTopicHeatmap(sheet, subject, students) : '';
        return `<section class="item-subject"><h3>${escapeHtml(subject.subject)} <small>${subject.n} öğrenci · ${subject.questions.length} soru</small></h3>
          ${topicTable}
          <h4>Soru tablosu</h4>
          <div class="table-wrap"><table class="report-table item-table"><thead><tr><th scope="col">Soru</th>${showTopic ? '<th scope="col">Kazanım / konu</th>' : ''}<th scope="col">Cevap</th><th scope="col">Doğru oranı</th><th scope="col">Güçlük</th><th scope="col">Ayırt edicilik</th><th scope="col">Şık dağılımı</th><th scope="col">Not</th></tr></thead><tbody>${rows}</tbody></table></div>
          ${heat}</section>`;
      }).join('');
      els.reportCard.innerHTML = `<article class="item-analysis-report">
        ${letterheadHtml('Soru ve Kazanım Analizi', `${exam.name} · ${formatDate(exam.date)}`)}
        <div class="report-kpis">
          <div class="report-kpi"><span>Optiği girilen öğrenci</span><b>${data.n}</b></div>
          <div class="report-kpi"><span>Soru sayısı</span><b>${questions.length}</b></div>
          <div class="report-kpi"><span>Ortalama doğru oranı</span><b>${percentText(meanP)}</b></div>
          <div class="report-kpi"><span>Sınıfın yarısından azının doğru yaptığı</span><b>${hard.length} soru</b></div>
        </div>
        <p class="analysis-caption">Doğru oranı (güçlük), soruyu doğru yanıtlayan öğrencilerin oranıdır: %80 üstü çok kolay, %40–60 orta, %20 altı çok zor. Ayırt edicilik, sınavda en yüksek ve en düşük puanı alan %27'lik grupların bu sorudaki doğru oranı farkıdır; 0,30 ve üzeri iyi, negatif değer cevap anahtarı hatasına işaret edebilir. ${data.discrimination ? '' : `Ayırt edicilik en az ${analysisApi.MIN_DISCRIMINATION} öğrenci gerektirdiği için bu sınavda hesaplanmadı. `}${data.subjects.some(subject => subject.hasTopics) ? '' : 'Kazanım girilmediği için konu tablosu gösterilmiyor; cevap anahtarı adımında isteğe bağlı olarak ekleyebilirsiniz.'}</p>
        ${alerts.length ? `<div class="item-alerts"><h3>Dikkat edilecekler</h3><ul>${alerts.join('')}</ul></div>` : '<p class="analysis-caption">Belirgin bir sorun görünmüyor: cevap anahtarıyla çelişen ya da sınıfın çoğunun yapamadığı soru yok.</p>'}
        ${subjectHtml}
        ${reportFooterHtml()}
      </article>`;
    }

    function studentTopicHeatmap(sheet, subject, students) {
      const analysisApi = window.KemalSinavAnaliz;
      const key = sheet.keys[subject.subject];
      const topicList = analysisApi.normalizeTopics(sheet.topics, sheet.keys)?.[subject.subject];
      const names = subject.topics.filter(topic => !topic.untagged).map(topic => topic.name);
      const rows = Object.entries(sheet.answers || {}).filter(([id, row]) => students.has(id) && typeof row?.[subject.subject] === 'string')
        .map(([id, row]) => ({ student: students.get(id), cells: new Map(analysisApi.topicRows(key, topicList, row[subject.subject]).map(item => [item.name.toLocaleLowerCase('tr'), item])) }))
        .sort((a, b) => fullName(a.student).localeCompare(fullName(b.student), 'tr'));
      if (!rows.length) return '';
      return `<h4>Öğrenci × kazanım tablosu</h4>
        <div class="table-wrap"><table class="report-table item-heatmap"><thead><tr><th scope="col">Öğrenci</th>${names.map(name => `<th scope="col">${escapeHtml(name)}</th>`).join('')}</tr></thead><tbody>
        ${rows.map(row => `<tr><th scope="row">${escapeHtml(fullName(row.student))}</th>${names.map(name => {
          const cell = row.cells.get(name.toLocaleLowerCase('tr'));
          return cell ? `<td class="${scoreBand(cell.percent / 100)}" title="${cell.d} doğru · ${cell.y} yanlış · ${cell.b} boş">%${formatNumber(cell.percent)}</td>` : '<td>—</td>';
        }).join('')}</tr>`).join('')}
        </tbody></table></div>
        <p class="analysis-caption">Yeşil: %70 ve üzeri · Sarı: %50–69 · Turuncu: %50'nin altında. Hücrenin üzerine gelince doğru, yanlış ve boş sayısı görünür.</p>`;
    }

    function selectedExamSet() {
      const value = els.reportExam.value;
      if (value === "__all__") return activeExams();
      if (value === "__trials__") return activeTrialExams();
      if (value.startsWith('category:')) return activeExams().filter(exam => examCategory(exam) === value.slice(9));
      if (value === '__selected__') {
        const chosen = new Set(Array.from(els.reportExamPicker.querySelectorAll('input:checked')).map(input => input.value));
        return activeExams().filter(exam => chosen.has(exam.id));
      }
      const exam = activeExams().find((item) => item.id === value);
      return exam ? [exam] : [];
    }

    function updateSubjectPicker() {
      const subjects = Array.from(new Set(selectedExamSet().flatMap((exam) => exam.subjects || [])));
      els.subjectPicker.innerHTML = subjects.map((subject) => (
        `<label class="check-chip"><input type="checkbox" value="${escapeHtml(subject)}" checked> ${escapeHtml(subject)}</label>`
      )).join("") || `<span class="badge red">Ders verisi yok</span>`;
      els.subjectPicker.querySelectorAll("input").forEach(input => input.addEventListener("change", () => {
        if (!selectedSubjects().length) {
          input.checked = true;
          toast("Karne için en az bir ders seçin.");
        }
        buildReport();
      }));
    }

    function selectedSubjects() {
      return Array.from(els.subjectPicker.querySelectorAll("input:checked")).map((input) => input.value);
    }

    function renderReportOptions() {
      const type = els.reportType?.value || "academic";
      const usesAcademicSelectors = ['academic', 'comparison', 'classAnalysis'].includes(type);
      const bookOptions = document.getElementById('reportBookOptions');
      if (bookOptions) bookOptions.hidden = type !== 'academic';
      const onlyBooks = type === 'academic' && reportBookMode() === 'books';
      if (els.classAnalysisOptions) els.classAnalysisOptions.hidden = type !== 'classAnalysis';
      if (els.reportSubjectOptions) els.reportSubjectOptions.hidden = !usesAcademicSelectors || onlyBooks;
      if (els.analysisOverview) els.analysisOverview.hidden = !usesAcademicSelectors || onlyBooks;
      els.refreshReportBtn.textContent = type === 'classAnalysis' || type === 'itemAnalysis' ? 'Analizi Oluştur' : type === 'rankingList' ? 'Listeyi Oluştur' : 'Karneyi Oluştur';
      els.downloadAnalysisExcelBtn.style.display = usesAcademicSelectors && !onlyBooks ? '' : 'none';
      els.shareWhatsappBtn.style.display = ['classAnalysis', 'rankingList', 'itemAnalysis'].includes(type) ? 'none' : '';
      document.querySelectorAll('[data-report-mode]').forEach(button => {button.setAttribute('aria-selected',String(button.dataset.reportMode === type));});
      els.reportExamPicker.hidden = !usesAcademicSelectors || onlyBooks || els.reportExam.value !== '__selected__';
      document.querySelectorAll(".report-option-panel").forEach((panel) => panel.classList.remove("active"));
      [els.reportStudent, els.reportExam, els.subjectPicker].forEach((element) => {
        const field = element?.closest(".field");
        if (field) field.style.display = usesAcademicSelectors && (!onlyBooks || element === els.reportStudent) ? "" : "none";
      });
      if (type === 'classAnalysis') els.reportStudent.closest('.field').style.display = 'none';
      if (type === "classList") els.classListOptions.classList.add("active");
      if (type === "rankingList") els.rankingReportOptions.classList.add("active");
      if (type === 'itemAnalysis') document.getElementById('itemAnalysisOptions')?.classList.add('active');
      if (type === "meetings") els.meetingReportOptions.classList.add("active");
      if (type === "studentSummary") els.studentSummaryOptions.classList.add("active");
      if (type === "development") { els.reportStudent.closest(".field").style.display = ""; document.getElementById("developmentReportOptions")?.classList.add("active"); }
    }

    function selectedRankingExam() {
      if (isTrialAverageRanking()) return null;
      const exams = activeExams().filter(exam => examCategory(exam) !== 'individual');
      return exams.find(exam => exam.id === els.rankingExam?.value) || exams[0] || null;
    }

    function isTrialAverageRanking() {
      return els.rankingExam?.value === AVERAGE_RANKING;
    }

    function showSubjectDetails() {
      return els.reportSubjectDetails?.checked !== false;
    }

    function renderRankingFilters() {
      if (!els.rankingExam) return;
      const aggregate = isTrialAverageRanking();
      const minField = document.getElementById('rankingMinField');
      if (minField) minField.hidden = !aggregate;
      [els.rankingScope, els.rankingClassFilter, els.rankingSchoolFilter, els.rankingProvinceFilter].forEach(select => {
        const field = select?.closest('.field');
        if (field) field.hidden = aggregate;
      });
      if (aggregate) return;
      const exam = selectedRankingExam();
      const rows = exam ? examParticipantRows(exam) : [];
      fillRankingFilter(els.rankingClassFilter, rows.map((row) => row.className), "Tüm sınıflar");
      fillRankingFilter(els.rankingSchoolFilter, rows.map((row) => row.schoolName), "Tüm okullar");
      fillRankingFilter(els.rankingProvinceFilter, rows.map((row) => row.provinceName), "Tüm iller");
    }

    function fillRankingFilter(select, values, allLabel) {
      if (!select) return;
      const current = select.value;
      const unique = Array.from(new Set(values.map(cleanName).filter(Boolean))).sort((a, b) => a.localeCompare(b, "tr"));
      select.innerHTML = `<option value="__all__">${escapeHtml(allLabel)}</option>` + unique.map((value) => (
        `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`
      )).join("");
      if (current && (current === "__all__" || unique.includes(current))) select.value = current;
    }

    function renderMeetingPicker() {
      const studentId = els.meetingReportStudent?.value || "__all__";
      const meetings = allMeetings().filter((item) => studentId === "__all__" || item.student.id === studentId);
      els.meetingPicker.innerHTML = meetings.map((item) => (
        `<label class="check-chip"><input type="checkbox" value="${escapeHtml(item.id)}" checked> ${escapeHtml(formatDate(item.meeting.date))} · ${escapeHtml(fullName(item.student))}</label>`
      )).join("") || `<span class="badge red">Kayıtlı görüşme yok</span>`;
      els.meetingPicker.querySelectorAll("input").forEach((input) => input.addEventListener("change", buildReport));
    }

    function renderSummaryPickers() {
      const student = state.students.find((item) => item.id === els.summaryStudent?.value) || activeStudents()[0];
      if (!student) {
        els.summaryNoteSelect.innerHTML = `<option value="">Not yok</option>`;
        els.summaryMeetingSelect.innerHTML = `<option value="">Görüşme yok</option>`;
        return;
      }
      els.summaryNoteSelect.innerHTML = `<option value="">Seçilmedi</option>` + (student.notes || []).map((note) => (
        `<option value="${escapeHtml(note.id)}">${formatDate(note.date)} · ${escapeHtml(note.text.slice(0, 42))}</option>`
      )).join("");
      els.summaryMeetingSelect.innerHTML = `<option value="">Seçilmedi</option>` + (student.meetings || []).map((meeting) => (
        `<option value="${escapeHtml(meeting.id)}">${formatDate(meeting.date)} · ${escapeHtml(meeting.type)} · ${escapeHtml(meeting.text.slice(0, 32))}</option>`
      )).join("");
    }

    function allMeetings() {
      return activeStudents().flatMap((student) => (student.meetings || []).map((meeting) => ({
        id: `${student.id}__${meeting.id}`,
        student,
        meeting
      }))).sort((a, b) => String(b.meeting.date || "").localeCompare(String(a.meeting.date || "")));
    }

    function letterheadHtml(title, subtitle = "") {
      const current = activeClass();
      const school = state.teacher?.schoolName || "Kemal Öğretmenim";
      return `
        <div class="letterhead">
          <div class="letterhead-logo">${state.teacher?.schoolLogo ? `<img src="${escapeHtml(safeImageSource(state.teacher.schoolLogo))}" alt="">` : systemLogoHtml()}</div>
          <div>
            <h2>${escapeHtml(title)}</h2>
            <p>${escapeHtml(school)}${subtitle ? ` · ${escapeHtml(subtitle)}` : ""}</p>
          </div>
          <div class="letterhead-meta">
            <div>${escapeHtml(current?.name || "Sınıf")}</div>
            <div>${escapeHtml(current?.teacherName || state.teacher?.name || "Kemal Öğretmen")}</div>
            <div>${formatDate(today())}</div>
          </div>
        </div>
      `;
    }

    function reportFooterHtml() {
      return `
        <div class="report-footer">
          <div class="report-brand">
            <div class="report-brand-logo">${systemLogoHtml()}</div>
            <div class="report-brand-name">
              <strong>Kemal Öğretmenim</strong>
              <span>Ölçme değerlendirme sistemi</span>
            </div>
          </div>
          <span>By Kemal Öğretmen · kemalogretmenim.com.tr</span>
        </div>
      `;
    }

    function photoBoxHtml(student, className = "class-list-photo") {
      return `<div class="${className}">${student.photo ? `<img src="${escapeHtml(safeImageSource(student.photo))}" alt="" style="${studentPhotoStyle(student)}">` : escapeHtml(initials(student))}</div>`;
    }

    function buildRankingListReport() {
      if (isTrialAverageRanking()) return buildTrialAverageRankingReport();
      const exam = selectedRankingExam();
      if (!exam) {
        els.reportCard.innerHTML = `<div class="empty">Sıralama listesi için önce sınav ekleyin.</div>`;
        return;
      }
      const allRows = examParticipantRows(exam).filter((row) => isFiniteNumber(row.score));
      if (!allRows.length) {
        els.reportCard.innerHTML = `<div class="empty">Bu sınavda sıralanabilecek sonuç bulunamadı.</div>`;
        return;
      }
      const weighted = isWeightedExam(exam);
      const filteredRows = filterRankingRows(allRows);
      const rankedRows = rankParticipantRows(filteredRows);
      const currentClass = activeClass();
      const summary = rankingSummaryData(exam, allRows, weighted);
      const scopeTitle = {
        class: "Sınıf Listesi",
        school: "Okul Listesi",
        province: "İl Listesi",
        all: "Tüm Öğrenciler"
      }[els.rankingScope.value || "class"] || "Sıralama Listesi";
      const scoreHeader = weighted ? "<th>Puan</th><th>Başarı</th>" : "<th>Başarı</th>";
      const scoreCells = (row) => weighted
        ? `<td><strong>${formatScore(row.score, row.maxScore)}</strong></td><td>${formatPercent(row.percent)}</td>`
        : `<td><strong>${formatPercent(row.percent)}</strong></td>`;

      els.reportCard.className = "report-card official-report";
      els.reportCard.innerHTML = `
        ${letterheadHtml("Sınav Sıralama Listesi", `${exam.name} · ${formatDate(exam.date)} · ${scopeTitle}`)}
        <div class="report-kpis">
          <div class="report-kpi"><span>Soru Sayısı</span><b>${summary.questionCount || "-"}</b></div>
          <div class="report-kpi"><span>Katılımcı</span><b>${summary.totalCount}</b></div>
          <div class="report-kpi"><span>Yüzdelik Başarı</span><b>${formatPercent(summary.percentAverage)}</b></div>
          <div class="report-kpi"><span>${weighted ? "Ortalama Puan" : "Sınıf Sayısı"}</span><b>${weighted ? formatScore(summary.scoreAverage, summary.maxScore) : summary.classCount}</b></div>
          ${weighted ? `<div class="report-kpi"><span>Sınıf Sayısı</span><b>${summary.classCount}</b></div>` : ""}
        </div>
        <div class="comparison-grid">
          ${rankingInfoCard("Sınıfım", summary.classRows, weighted, summary.maxScore, "Sınıf içi sonuç")}
          ${rankingInfoCard("Okul", summary.schoolRows, weighted, summary.maxScore, summary.schoolRank)}
          ${rankingInfoCard("İl", summary.provinceRows, weighted, summary.maxScore, summary.provinceRank)}
          ${rankingInfoCard("Tüm Katılımcılar", summary.allRows, weighted, summary.maxScore, summary.overallRank)}
        </div>
        <div class="table-wrap">
          <table class="report-table">
            <thead>
              <tr><th>Sıra</th><th>Öğrenci</th><th>Okul No</th><th>Sınıf</th><th>Okul</th><th>İl</th><th>D</th><th>Y</th><th>B</th><th>Net</th>${scoreHeader}</tr>
            </thead>
            <tbody>
              ${rankedRows.map((row) => `
                <tr>
                  <td><strong>${escapeHtml(row.rank)}</strong></td>
                  <td><strong>${escapeHtml(row.name)}</strong></td>
                  <td>${escapeHtml(row.schoolNo || "-")}</td>
                  <td>${escapeHtml(row.className || "-")}</td>
                  <td>${escapeHtml(row.schoolName || "-")}</td>
                  <td>${escapeHtml(row.provinceName || "-")}</td>
                  <td>${escapeHtml(row.d)}</td>
                  <td>${escapeHtml(row.y)}</td>
                  <td>${escapeHtml(row.b)}</td>
                  <td>${formatNet(row.net)}</td>
                  ${scoreCells(row)}
                </tr>
              `).join("") || `<tr><td colspan="${weighted ? 12 : 11}">Seçili filtrelerde öğrenci yok.</td></tr>`}
            </tbody>
          </table>
        </div>
        <div class="feedback-grid">
          <div class="feedback-card"><strong>Liste Notu</strong>${escapeHtml(rankingListNote(filteredRows, allRows))}</div>
          <div class="feedback-card"><strong>Sıralama Kuralı</strong>Aynı görünen puanı alan öğrenciler aynı sırada gösterilir.</div>
        </div>
        ${reportFooterHtml()}
      `;
    }

    function sharedReportPointScale(entries) {
      const max = entries[0]?.result.total?.maxScore;
      return isFiniteNumber(max) && max > 0 && entries.some(({ exam }) => isWeightedExam(exam)) &&
        entries.every(({ result }) => result.total?.maxScore === max && isFiniteNumber(result.total?.score) &&
          result.total.score >= 0 && result.total.score <= max) ? max : null;
    }

    function activeTrialExams() {
      // Imports made before the exam type field was added were not labelled.
      return activeExams().filter(exam => examCategory(exam) === 'general');
    }

    function trialAverageRankingData() {
      const exams = activeTrialExams();
      const data = classAnalysis(exams, []);
      const maxScore = sharedReportPointScale(data.snapshots.flatMap(({ exam, rows }) => rows.map(({ result }) => ({ exam, result }))));
      const rows = data.students.map(({ student, entries, percent }) => ({
        name: fullName(student),
        schoolNo: student.schoolNo,
        percent,
        count: entries.length,
        score: maxScore ? average(entries.map(({ result }) => result.total.score)) : percent
      }));
      const validExamCount = data.snapshots.filter(item => item.rows.length).length;
      // Tek iyi sonuçla listenin başına çıkılmasın: varsayılan olarak denemelerin en az yarısına girenler sıralanır.
      const min = Math.max(1, sinavAnaliz()?.participationThreshold(validExamCount, document.getElementById('rankingMinParticipation')?.value || 'half') || 1);
      const ranked = rankParticipantRows(rows.filter(row => row.count >= min));
      return {
        examCount: exams.length,
        validExamCount,
        maxScore,
        ranked,
        min,
        few: rows.filter(row => row.count && row.count < min),
        missing: rows.filter(row => !row.count),
        percent: average(ranked.map(row => row.percent)),
        score: average(ranked.map(row => row.score))
      };
    }

    function buildTrialAverageRankingReport() {
      const { examCount, validExamCount, maxScore, ranked, missing, percent, score, min = 1, few = [] } = trialAverageRankingData();
      els.reportCard.className = "report-card official-report";
      if (!ranked.length) {
        els.reportCard.innerHTML = '<div class="empty">Bu sınıfta ortalaması alınabilecek geçerli deneme sonucu yok.</div>';
        return;
      }
      els.reportCard.innerHTML = `
        <article class="trial-ranking-report">
          ${letterheadHtml("Deneme Ortalaması Sıralaması", "Sınıf içi sıralama")}
          <div class="report-kpis">
            <div class="report-kpi"><span>Sonucu olan deneme</span><b>${validExamCount} / ${examCount}</b></div>
            <div class="report-kpi"><span>Sıralanan öğrenci</span><b>${ranked.length} / ${ranked.length + few.length + missing.length}</b></div>
            <div class="report-kpi"><span>Sınıf başarı ortalaması</span><b>${formatPercent(percent)}</b></div>
            ${maxScore ? `<div class="report-kpi"><span>Sınıf puan ortalaması</span><b>${formatNumber(score)} / ${formatNumber(maxScore)}</b></div>` : ""}
          </div>
          <p class="analysis-caption">Her öğrencinin geçerli denemeleri eşit ağırlıklıdır. Eksik sonuçlar ortalamaya katılmaz. Aynı görünen ortalamalar aynı sırayı alır. ${min > 1 ? `En az ${min} denemeye giren öğrenciler sıralanır; daha az katılanlar listenin sonunda ayrıca gösterilir. ` : ''}${maxScore ? "Liste ortak ölçekli ortalama puana göre sıralanır." : "Liste ortalama başarı yüzdesine göre sıralanır."}</p>
          <div class="table-wrap">
            <table class="report-table trial-ranking-table">
              <thead><tr><th scope="col">Sıra</th><th scope="col">Öğrenci</th><th scope="col">Okul No</th><th scope="col">Deneme</th><th scope="col">Ort. başarı</th>${maxScore ? '<th scope="col">Ort. puan</th>' : ''}</tr></thead>
              <tbody>
                ${[...ranked, ...few, ...missing].map(row => `
                  <tr><td><strong>${row.rank ?? "—"}</strong></td><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.schoolNo || "—")}</td>
                  <td>${row.count} / ${examCount}${row.count && row.count < min ? ' <small class="badge gold">Az katılım</small>' : ''}</td><td><strong>${row.count ? formatPercent(row.percent) : "Sonuç yok"}</strong></td>
                  ${maxScore ? `<td>${row.count ? `${row.score.toFixed(1).replace(".", ",")} / ${formatNumber(maxScore)}` : "—"}</td>` : ""}</tr>`).join("")}
              </tbody>
            </table>
          </div>
          ${reportFooterHtml()}
        </article>`;
    }

    function examParticipantRows(exam) {
      const current = activeClass();
      const activeIds = new Set(activeStudents().map((student) => student.id));
      return getExamParticipants(exam).map((participant) => {
        const student = participant.studentId ? state.students.find((item) => item.id === participant.studentId) : null;
        const result = participant.result || (participant.studentId ? exam.results?.[participant.studentId] : null);
        const classInfo = student ? state.classes.find((item) => item.id === student.classId) : null;
        const className = cleanName(participant.className || (student?.classId === state.activeClassId ? current?.name : classInfo?.name) || "");
        const schoolName = cleanName(participant.schoolName || (student?.classId === state.activeClassId ? state.teacher?.schoolName : "") || "");
        const provinceName = cleanName(participant.provinceName || student?.provinceName || "");
        const isOwnClass = !!(student?.classId === state.activeClassId || activeIds.has(participant.studentId) || (className && normalize(className) === normalize(current?.name || "")));
        return {
          id: participant.studentId || participant.id || participantKey(participant),
          name: participant.name || `${participant.firstName || ""} ${participant.lastName || ""}`.replace(/\s+/g, " ").trim() || (student ? fullName(student) : "İsimsiz Öğrenci"),
          schoolNo: participant.schoolNo || student?.schoolNo || "",
          className: className || (isOwnClass ? current?.name || "" : ""),
          schoolName,
          provinceName,
          isOwnClass,
          result,
          score: scoreForRanking(result),
          percent: result?.total?.percent,
          maxScore: result?.total?.maxScore || normalizeScoringOptions(exam.scoring).pointTotal || 100,
          d: result?.total?.d || 0,
          y: result?.total?.y || 0,
          b: result?.total?.b || 0,
          net: result?.total?.net
        };
      }).filter((row) => row.result);
    }

    function filterRankingRows(rows) {
      let filtered = rows.slice();
      const scope = els.rankingScope?.value || "class";
      if (scope === "class") filtered = filtered.filter((row) => row.isOwnClass);
      filtered = applyRankingFilter(filtered, "className", els.rankingClassFilter?.value);
      filtered = applyRankingFilter(filtered, "schoolName", els.rankingSchoolFilter?.value);
      filtered = applyRankingFilter(filtered, "provinceName", els.rankingProvinceFilter?.value);
      return filtered;
    }

    function applyRankingFilter(rows, key, value) {
      if (!value || value === "__all__") return rows;
      const target = normalize(value);
      return rows.filter((row) => normalize(row[key] || "") === target);
    }

    function rankParticipantRows(rows) {
      const scores = rows.map((row) => ({ score: row.score }));
      return rows.map((row) => ({ ...row, rank: rankInScores(scores, row.score) }))
        .sort((a, b) => roundedRankScore(b.score) - roundedRankScore(a.score) || a.name.localeCompare(b.name, "tr"));
    }

    function rankingSummaryData(exam, rows, weighted) {
      const current = activeClass();
      const ownClassRows = rows.filter((row) => row.isOwnClass);
      const ownSchool = cleanName(state.teacher?.schoolName || ownClassRows.find((row) => row.schoolName)?.schoolName || "");
      const ownProvince = cleanName(ownClassRows.find((row) => row.provinceName)?.provinceName || "");
      const schoolRows = ownSchool ? rows.filter((row) => normalize(row.schoolName) === normalize(ownSchool)) : rows;
      const provinceRows = ownProvince ? rows.filter((row) => normalize(row.provinceName) === normalize(ownProvince)) : rows;
      const scoring = normalizeScoringOptions(exam.scoring);
      const maxScore = scoring.pointTotal || scoring.maxScore;
      return {
        questionCount: Math.max(...rows.map((row) => row.result?.total?.questionCount || 0), 0),
        totalCount: rows.length,
        classCount: enteredClassCount(rows),
        percentAverage: average(rows.map((row) => row.percent).filter(isFiniteNumber)),
        scoreAverage: average(rows.map((row) => row.score).filter(isFiniteNumber)),
        maxScore,
        classRows: ownClassRows,
        schoolRows,
        provinceRows,
        allRows: rows,
        schoolRank: classRankText(ownClassRows, schoolRows, weighted),
        provinceRank: classRankText(ownClassRows, provinceRows, weighted),
        overallRank: classRankText(ownClassRows, rows, weighted),
        className: current?.name || "Sınıfım"
      };
    }

    function rankingInfoCard(title, rows, weighted, maxScore, rankText) {
      const count = rows.length;
      const percentAvg = average(rows.map((row) => row.percent).filter(isFiniteNumber));
      const scoreAvg = average(rows.map((row) => row.score).filter(isFiniteNumber));
      const metric = weighted ? formatScore(scoreAvg, maxScore) : formatPercent(percentAvg);
      return `
        <div class="comparison-card">
          <span>${escapeHtml(title)}</span>
          <b>${metric}</b>
          <p style="margin:6px 0 0;color:#667085;font-weight:800">${count} öğrenci${rankText ? ` · ${escapeHtml(rankText)}` : ""}</p>
          <div class="progress-bar"><div class="progress-fill" style="width:${clampPercent(percentAvg)}%"></div></div>
        </div>
      `;
    }

    function classRankText(ownClassRows, scopeRows, weighted) {
      if (!ownClassRows.length || !scopeRows.length) return "Sınıf sırası yok";
      const ownScore = average(ownClassRows.map((row) => weighted ? row.score : row.percent).filter(isFiniteNumber));
      if (!isFiniteNumber(ownScore)) return "Sınıf sırası yok";
      const groups = classGroupScores(scopeRows, weighted);
      const ownKey = normalize(activeClass()?.name || "Sınıfım");
      const directGroups = groups.filter((group) => group.key !== ownKey || group.isOwnClass);
      if (directGroups.length > 1) {
        return `Sınıf sırası ${rankInScores(directGroups, ownScore)} / ${directGroups.length}`;
      }
      const otherRows = scopeRows.filter((row) => !row.isOwnClass);
      const otherAvg = average(otherRows.map((row) => weighted ? row.score : row.percent).filter(isFiniteNumber));
      if (!isFiniteNumber(otherAvg)) return "Sınıf sırası 1 / 1";
      return `Genel ortalamaya göre ${ownScore >= otherAvg ? "1 / 2" : "2 / 2"}`;
    }

    function classGroupScores(rows, weighted = false) {
      const groups = new Map();
      rows.forEach((row) => {
        const label = row.isOwnClass ? (activeClass()?.name || "Sınıfım") : (row.className || row.schoolName || row.provinceName || "Diğer katılımcılar");
        const key = normalize(label);
        if (!groups.has(key)) groups.set(key, { key, label, values: [], isOwnClass: false });
        const group = groups.get(key);
        group.isOwnClass = group.isOwnClass || row.isOwnClass;
        const value = weighted ? row.score : row.percent;
        if (isFiniteNumber(value)) group.values.push(value);
      });
      return Array.from(groups.values())
        .map((group) => ({ ...group, score: average(group.values) }))
        .filter((group) => isFiniteNumber(group.score));
    }

    function enteredClassCount(rows) {
      const classes = new Set(rows.map((row) => cleanName(row.className)).filter(Boolean).map(normalize));
      if (rows.some((row) => row.isOwnClass)) classes.add(normalize(activeClass()?.name || "Sınıfım"));
      return classes.size || "-";
    }

    function isWeightedExam(exam) {
      const scoring = normalizeScoringOptions(exam.scoring);
      return scoring.pointTotal > 0 || scoring.maxScore !== 100;
    }

    function rankingListNote(filteredRows, allRows) {
      if (filteredRows.length === allRows.length) return "Liste tüm katılımcı havuzuna göre hazırlanmıştır.";
      return `${filteredRows.length} öğrenci seçili filtrelerle listelendi. Üst özet kartlarında sınavın genel havuzu ayrıca korunur.`;
    }

    function buildClassListReport() {
      const students = activeStudents().slice().sort((a, b) => naturalStudentKey(a).localeCompare(naturalStudentKey(b), "tr"));
      if (!students.length) {
        els.reportCard.innerHTML = `<div class="empty">Resimli sınıf listesi için önce öğrenci ekleyin.</div>`;
        return;
      }
      const showParents = els.classListParents.checked;
      els.reportCard.className = "report-card official-report";
      els.reportCard.innerHTML = `
        ${letterheadHtml("Resimli Sınıf Listesi", `${students.length} öğrenci`)}
        <div class="class-list-grid">
          ${students.map((student) => `
            <div class="class-list-card">
              ${photoBoxHtml(student)}
              <div>
                <strong>${escapeHtml(fullName(student))}</strong>
                <span>${student.schoolNo ? `Okul No: ${escapeHtml(String(student.schoolNo))}` : "Okul numarası yok"}</span>
                ${showParents ? `<span>Anne: ${escapeHtml(student.family?.motherName || "-")}</span><span>Baba: ${escapeHtml(student.family?.fatherName || "-")}</span>` : ""}
              </div>
            </div>
          `).join("")}
        </div>
        ${reportFooterHtml()}
      `;
    }

    function buildMeetingReport() {
      const selected = new Set(Array.from(els.meetingPicker.querySelectorAll("input:checked")).map((input) => input.value));
      const meetings = allMeetings().filter((item) => selected.has(item.id));
      if (!meetings.length) {
        els.reportCard.innerHTML = `<div class="empty">Raporlamak için görüşme seçin.</div>`;
        return;
      }
      els.reportCard.className = "report-card official-report";
      els.reportCard.innerHTML = `
        ${letterheadHtml("Veli Görüşme Raporu", `${meetings.length} görüşme kaydı`)}
        <div class="table-wrap">
          <table class="meeting-report-table">
            <thead><tr><th>Tarih</th><th>Öğrenci</th><th>Okul No</th><th>Görüşme</th><th>Not</th></tr></thead>
            <tbody>
              ${meetings.map(({ student, meeting }) => `
                <tr>
                  <td>${formatDate(meeting.date)}</td>
                  <td><strong>${escapeHtml(fullName(student))}</strong></td>
                  <td>${escapeHtml(String(student.schoolNo || "-"))}</td>
                  <td>${escapeHtml(meeting.type || "-")}</td>
                  <td>${escapeHtml(meeting.text || "")}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        ${reportFooterHtml()}
      `;
    }

    function buildStudentSummaryReport() {
      const student = state.students.find((item) => item.id === els.summaryStudent.value) || activeStudents()[0];
      if (!student) {
        els.reportCard.innerHTML = `<div class="empty">Öğrenci bilgi özeti için önce öğrenci seçin.</div>`;
        return;
      }
      const note = (student.notes || []).find((item) => item.id === els.summaryNoteSelect.value);
      const meeting = (student.meetings || []).find((item) => item.id === els.summaryMeetingSelect.value);
      const family = student.family || {};
      els.reportCard.className = "report-card official-report";
      els.reportCard.innerHTML = `
        ${letterheadHtml("Öğrenci Bilgi Özeti", fullName(student))}
        <div class="summary-hero">
          ${photoBoxHtml(student, "summary-photo")}
          <div>
            <h2 style="margin:0;font-size:28px">${escapeHtml(fullName(student))}</h2>
            <p style="margin:6px 0 0;color:#465364;font-weight:800">${escapeHtml(activeClass()?.name || "-")} · ${escapeHtml(state.teacher?.schoolName || "Okul bilgisi yok")}</p>
            <p style="margin:4px 0 0;color:#667085;font-weight:800">Okul No: ${escapeHtml(String(student.schoolNo || "-"))} · Doğum: ${student.birthDate ? formatDate(student.birthDate) : "-"}</p>
          </div>
        </div>
        <div class="summary-grid">
          ${els.summaryFamily.checked ? `
            <div class="summary-box"><span>Anne</span><b>${escapeHtml(family.motherName || "-")}</b><p>${escapeHtml([family.motherPhone, family.motherStatus].filter(Boolean).join(" · "))}</p></div>
            <div class="summary-box"><span>Baba</span><b>${escapeHtml(family.fatherName || "-")}</b><p>${escapeHtml([family.fatherPhone, family.fatherStatus].filter(Boolean).join(" · "))}</p></div>
          ` : ""}
          ${els.summaryFamilyDetails.checked ? `
            <div class="summary-box"><span>Veli birlikteliği</span><b>${escapeHtml(family.parentsMaritalStatus || "-")}</b><p>${escapeHtml(family.custodyInfo ? `Çocuk: ${family.custodyInfo}` : "")}</p></div>
            <div class="summary-box"><span>Yedek iletişim</span><b>${escapeHtml(family.backupContactName || "-")}</b><p>${escapeHtml([family.backupContactRelation, family.backupContactPhone].filter(Boolean).join(" · "))}</p></div>
            <div class="summary-box"><span>Ev ve ulaşım</span><b>${escapeHtml([family.homeOwnership, family.schoolTransport].filter(Boolean).join(" · ") || "-")}</b><p>${escapeHtml([family.householdSize ? `Evde ${family.householdSize} kişi` : "", family.siblingCount ? `${family.siblingCount} kardeş` : ""].filter(Boolean).join(" · "))}</p></div>
            <div class="summary-box"><span>Çalışma ortamı</span><b>${escapeHtml(family.studyRoomStatus || "-")}</b></div>
            <div class="summary-box full"><span>Kazandığı başarılar</span><p>${escapeHtml(family.studentAchievements || "-")}</p></div>
            <div class="summary-box full"><span>Ek program / özel durumlar</span><p>${escapeHtml(family.specialPrograms || "-")}</p></div>
          ` : ""}
          ${els.summaryAddress.checked ? `<div class="summary-box full"><span>Adres</span><p>${escapeHtml(student.address || "-")}</p></div>` : ""}
          ${els.summaryHealth.checked ? `<div class="summary-box full"><span>Sağlık Bilgileri</span><p>${escapeHtml(student.healthStatus || "-")}</p></div>` : ""}
          ${els.summaryNote.checked ? `<div class="summary-box full"><span>Seçili Öğretmen Notu</span><p>${note ? `${formatDate(note.date)} · ${escapeHtml(note.text)}` : "Seçili not yok."}</p></div>` : ""}
          ${els.summaryMeeting.checked ? `<div class="summary-box full"><span>Seçili Veli Görüşmesi</span><p>${meeting ? `${formatDate(meeting.date)} · ${escapeHtml(meeting.type)} · ${escapeHtml(meeting.text)}` : "Seçili görüşme yok."}</p></div>` : ""}
        </div>
        ${reportFooterHtml()}
      `;
    }

    function comparisonReportHtml(student) {
      const exams = comparisonExamSet(student.id);
      const snapshots = exams.map((exam) => comparisonSnapshot(exam, student.id));
      const valid = snapshots.filter(item => isFiniteNumber(item.percent));
      if (valid.length < 2) {
        return `<div class="empty">${escapeHtml(fullName(student))}: karşılaştırmalı karne için seçili sınavlarda en az iki sonuç olmalı.</div>`;
      }
      const first = valid[0];
      const latest = valid[valid.length - 1];
      const percentDelta = valueDelta(latest.percent, first.percent);
      const subjects = comparisonSubjects(snapshots, selectedSubjects());
      const trendChart = analysisTrendChart(snapshots);
      const pointScale = exams.every(exam => exam.showRankings) && selectedReportCoversAllSubjects(exams)
        ? sharedReportPointScale(valid) : null;
      const pointsChart = pointScale ? analysisTrendChart(
        snapshots.map(item => ({ ...item, percent: item.result.total.score ?? null })),
        false, pointScale
      ) : "";
      const examCountChart = buildExamCountStackedBars(snapshots);
      const subjectDeltaCards = showSubjectDetails() ? buildSubjectDeltaCards(snapshots, subjects) : "";
      const currentClass = activeClass();
      const teacherName = currentClass?.teacherName || state.teacher?.name || "Kemal Öğretmen";
      const feedback = feedbackReportHtml(student, latest.exam, exams, selectedSubjects(), showSubjectDetails());

      return `
        <div class="report-header">
          <div>
            <h2>${escapeHtml(fullName(student))}</h2>
            <p>Karşılaştırmalı İzleme Karnesi · ${escapeHtml(currentClass?.name || "")} · ${snapshots.length} deneme</p>
            <p>${escapeHtml(state.teacher?.schoolName || "")} ${state.teacher?.schoolName ? "·" : ""} ${escapeHtml(teacherName)}</p>
          </div>
          <div class="report-photo">${avatarHtml(student)}</div>
        </div>
        <div class="report-kpis">
          <div class="report-kpi"><span>İlk Deneme Başarısı</span><b>${formatPercent(first.percent)}</b><p>${escapeHtml(first.exam.name)} · ${formatDate(first.exam.date)}</p></div>
          <div class="report-kpi"><span>Son Deneme Başarısı</span><b class="${deltaClass(percentDelta)}">${formatPercent(latest.percent)}</b><p>${escapeHtml(latest.exam.name)} · ${formatDate(latest.exam.date)}</p></div>
          <div class="report-kpi"><span>Deneme Ortalaması</span><b>${formatPercent(average(valid.map(item => item.percent)))}</b><p>${valid.length} / ${snapshots.length} geçerli sonuç</p></div>
          <div class="report-kpi"><span>Başarı Değişimi</span><b class="${deltaClass(percentDelta)}">${formatPercentDelta(percentDelta)}</b><p>İlk denemeye göre</p></div>
        </div>
        <section data-comparison-section>
        <h3 class="report-section-title">Deneme Başarı Grafiği</h3>
        <div class="chart-panel">
          <div class="analysis-legend"><span class="legend-student">Öğrenci</span><span class="legend-class">Sınıf ortalaması</span></div>
          ${trendChart}
        </div>
        </section>
        ${pointsChart ? `<section data-comparison-section><h3 class="report-section-title">Deneme Puanı Gelişimi · ${formatNumber(pointScale)} üzerinden</h3><div class="chart-panel">${pointsChart}</div></section>` : ""}
        <section data-comparison-section>
        <h3 class="report-section-title">Doğru-Yanlış-Boş Gelişimi</h3>
        <div class="chart-panel">
          <div class="chart-panel-title"><strong>Her denemede cevap dağılımı</strong><span>Yeşil doğru, turuncu yanlış, gri boş</span></div>
          ${examCountChart}
        </div>
        </section>
        ${subjectDeltaCards ? `<section data-comparison-section>
          <h3 class="report-section-title">Ders Gelişim Özeti</h3>
          ${subjectDeltaCards}
        </section>` : ""}
        <section data-comparison-section>
        <h3 class="report-section-title">Deneme Bazlı Sayısal Özet</h3>
        <div class="table-wrap">
          <table class="report-table">
            <thead>
              <tr><th>Deneme</th><th>Tarih</th><th>Doğru</th><th>Yanlış</th><th>Boş</th><th>Başarı</th><th>Sınıf Ort.</th><th>Tüm Katılımcılar Ort.</th><th>Önceki Denemeye Göre</th></tr>
            </thead>
            <tbody>
              ${snapshots.map((item, index) => {
                const prev = index > 0 ? snapshots[index - 1] : null;
                const delta = prev ? valueDelta(item.percent, prev.percent) : null;
                return `
                  <tr>
                    <td><strong>${escapeHtml(item.exam.name)}</strong></td>
                    <td>${formatDate(item.exam.date)}</td>
                    <td>${formatNumber(item.d)}</td>
                    <td>${formatNumber(item.y)}</td>
                    <td>${formatNumber(item.b)}</td>
                    <td class="${deltaClass(index ? valueDelta(item.percent, first.percent) : 0)}"><strong>${formatPercent(item.percent)}</strong></td>
                    <td>${formatPercent(item.classAverage)}</td>
                    <td>${formatPercent(item.generalAverage)}</td>
                    <td>${prev ? `<span class="delta-pill ${deltaClass(delta)}">${formatPercentDelta(delta)}</span>` : `<span class="delta-pill status-mid">Başlangıç</span>`}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
        </section>
        ${showSubjectDetails() && subjects.length ? comparisonSubjectTables(snapshots, subjects) : ""}
        ${feedback}
        ${reportFooterHtml()}
      `;
    }

    function comparisonExamSet(studentId) {
      if (!state.students.some(student => student.id === studentId && student.classId === state.activeClassId)) return [];
      return selectedExamSet().slice()
        .sort((a, b) => `${a.date || ""} ${a.name || ""}`.localeCompare(`${b.date || ""} ${b.name || ""}`, "tr"));
    }

    function comparisonSubjectTables(snapshots, subjects) {
      const changes = subjects.map(subject => subjectProgress(snapshots, subject).delta);
      const tables = [];
      for (let start = 0; start < snapshots.length; start += 5) {
        const batch = snapshots.slice(start, start + 5);
        tables.push(`<section data-comparison-section>
          <h3 class="report-section-title">Ders Ders Karşılaştırma${snapshots.length > 5 ? ` · ${start + 1}–${start + batch.length}` : ""}</h3>
          <div class="table-wrap"><table class="report-table subject-matrix">
            <thead><tr><th>Ders</th>${batch.map(({ exam }) => `<th>${escapeHtml(exam.name)}<small>${formatDate(exam.date)}</small></th>`).join("")}<th>İlk–son farkı</th></tr></thead>
            <tbody>${subjects.map((subject, index) => `<tr>
              <td><strong>${escapeHtml(subject)}</strong></td>
              ${batch.map(item => {
                const result = subjectValue(item.result.subjects, subject);
                const classMean = subjectValue(item.subjectAverages, subject);
                const status = compareStatus(result?.percent, classMean);
                return `<td>${isFiniteNumber(result?.percent) ? `
                  <strong class="${status.className}">${formatPercent(result.percent)}</strong>
                  <small>Sınıf: ${formatPercent(classMean)}</small>
                  <small>${formatNumber(result.d)}D · ${formatNumber(result.y)}Y · ${formatNumber(result.b)}B</small>` : "—"}</td>`;
              }).join("")}
              <td><span class="delta-pill ${deltaClass(changes[index])}">${formatPercentDelta(changes[index])}</span></td>
            </tr>`).join("")}</tbody>
          </table></div>
        </section>`);
      }
      return tables.join("");
    }

    function selectedReportCoversAllSubjects(exams, selected = selectedSubjects()) {
      const keys = new Set(selected.map(normalize));
      return !keys.size || exams.every(exam => (exam.subjects || []).every(subject => keys.has(normalize(subject))));
    }

    function comparisonSnapshot(exam, studentId) {
      const selected = selectedSubjects();
      const result = projectReportResult(exam, exam.results?.[studentId], selected) || { subjects: {}, total: {} };
      return {
        exam,
        result,
        d: result.total?.d ?? null,
        y: result.total?.y ?? null,
        b: result.total?.b ?? null,
        percent: isFiniteNumber(result.total?.percent) ? result.total.percent : null,
        classAverage: average(classResultRows(exam, selected).map(row=>row.result.total.percent)),
        generalAverage: totalParticipantAverage(exam, selected),
        subjectAverages: showSubjectDetails() ? classAverages(exam) : null
      };
    }

    function comparisonSubjects(snapshots, selected) {
      const all = [...new Map(snapshots.flatMap(item=>Object.keys(item.result.subjects || {})).map(name=>[normalize(name),name])).values()];
      const pool = selected.length ? all.filter(subject=>selected.some(name=>normalize(name)===normalize(subject))) : all;
      return pool.sort((a, b) => a.localeCompare(b, "tr"));
    }

    function buildComparisonTrendChart(snapshots, classOnly = false, pointScale = null) {
      const width = 860;
      const left = 72;
      const right = 62;
      // İlk ve son nokta eksenden içeride durur; değer yazısı eksen yazısına binmez.
      const inset = 28;
      const chartWidth = width - left - right;
      const spacing = (chartWidth - inset * 2) / Math.max(1, snapshots.length - 1);
      // Sınav sayısı arttıkça yazılar küçülür, sonra dikey yazılır, en son seyreltilir.
      const vertical = spacing < 35;
      const step = Math.max(1, Math.ceil(14 / spacing));
      const shown = index => (snapshots.length - 1 - index) % step === 0;
      const smallText = spacing < 45 ? ' style="font-size:11px"' : '';
      const top = vertical ? 66 : 28;
      const bottom = vertical ? 82 : 66;
      const chartHeight = 192;
      const height = top + chartHeight + bottom;
      const labels = trendExamLabels(snapshots.map(item => item.exam), spacing * step);
      const chartDate = exam => spacing >= 72 ? formatDate(exam.date) : formatDate(exam.date).replace(/\.\d{4}$/, '');
      const max = pointScale || 100;
      const chartValue = value => pointScale ? formatNumber(value) : formatPercent(value);
      const y = (value) => top + chartHeight - (Math.min(max, Math.max(0, value)) / max) * chartHeight;
      const x = (index) => snapshots.length === 1 ? left + chartWidth / 2 : left + inset + spacing * index;
      const segments = key => {
        const groups=[];let current=[];
        snapshots.forEach((item,index)=>{if(isFiniteNumber(item[key])) current.push(`${x(index)},${y(item[key])}`);else if(current.length){groups.push(current);current=[];}});
        if(current.length) groups.push(current);
        return groups.map(points=>`<polyline class="${classOnly?'analysis-class-line':key==='classAverage'?'class-line':'trend-line'}" points="${points.join(' ')}"></polyline>`).join('');
      };
      const grid = [0, .25, .5, .75, 1].map((fraction) => {
        const tick = max * fraction;
        const yy = y(tick);
        return `<line class="grid-line" x1="${left}" y1="${yy}" x2="${width - right}" y2="${yy}"></line><text class="trend-axis" x="${left - 10}" y="${yy + 4}" text-anchor="end">${pointScale ? formatNumber(tick) : '%' + tick}</text>`;
      }).join("");
      const showClass = !classOnly && !pointScale;
      return `
        <svg class="comparison-trend-chart combo-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${pointScale ? 'Tarihe göre deneme puanı' : 'Tarihe göre başarı yüzdesi'}">
          ${grid}
          ${showClass ? segments('classAverage') : ''}
          ${segments('percent')}
          ${snapshots.map((item, index) => {
            const xx = x(index);
            const valueY = Math.max(16, y(item.percent) - 12);
            const dateY = height - (vertical ? 44 : 12);
            const turn = (yy) => vertical ? ` transform="rotate(-90 ${xx} ${yy})"` : '';
            return `
              ${showClass && isFiniteNumber(item.classAverage)?`<circle class="chart-dot-class" cx="${x(index)}" cy="${y(item.classAverage)}" r="4"><title>Sınıf ortalaması: ${formatPercent(item.classAverage)}</title></circle>`:''}
              ${isFiniteNumber(item.percent)?`<circle class="trend-dot" cx="${x(index)}" cy="${y(item.percent)}" r="${vertical ? 4 : 5}"></circle>${shown(index) ? `<text class="trend-value" x="${xx + (vertical ? 4 : 0)}" y="${valueY}" text-anchor="${vertical ? 'start' : 'middle'}"${turn(valueY)}${smallText}>${chartValue(item.percent)}</text>` : ''}`:''}
              <text class="trend-label" x="${xx}" y="${height - (vertical ? 58 : 30)}" text-anchor="middle"${smallText}>${shown(index) ? escapeHtml(labels[index]) : ''}<title>${escapeHtml(item.exam.name)}</title></text>
              ${shown(index) ? `<text class="trend-axis" x="${xx + (vertical ? 4 : 0)}" y="${dateY}" text-anchor="${vertical ? 'end' : 'middle'}"${turn(dateY)}${smallText}>${chartDate(item.exam)}</text>` : ''}
            `;
          }).join("")}
        </svg>
      `;
    }

    function buildExamCountStackedBars(snapshots) {
      if (!snapshots.length) return `<div class="empty">Deneme dağılımı için veri yok.</div>`;
      return `
        <div class="stacked-analysis">
          ${snapshots.filter(item => [item.d, item.y, item.b].every(isFiniteNumber)).map((item) => stackedCountRowHtml(shortExamLabel(item.exam), item.d, item.y, item.b, formatPercent(item.percent))).join("")}
        </div>
        ${countLegendHtml()}
      `;
    }

    function buildSubjectStackedBars(subjects) {
      if (!subjects.length) return `<div class="empty">Doğru-yanlış-boş dağılımı için seçili ders verisi yok.</div>`;
      return `
        <div class="stacked-analysis">
          ${subjects.map((item) => stackedCountRowHtml(item.name, item.d, item.y, item.b, formatPercent(item.percent))).join("")}
        </div>
        ${countLegendHtml()}
      `;
    }

    function stackedCountRowHtml(label, d, y, b, summary) {
      const total = (d || 0) + (y || 0) + (b || 0);
      const dWidth = percentWidth(d, total);
      const yWidth = percentWidth(y, total);
      const bWidth = percentWidth(b, total);
      return `
        <div class="stacked-row">
          <div class="stacked-label">${escapeHtml(label)}</div>
          <div class="stacked-track" aria-label="${escapeHtml(label)} doğru yanlış boş dağılımı">
            <div class="stacked-segment correct" style="width:${dWidth}%"></div>
            <div class="stacked-segment wrong" style="width:${yWidth}%"></div>
            <div class="stacked-segment blank" style="width:${bWidth}%"></div>
          </div>
          <div class="stacked-values">${summary ? `${escapeHtml(summary)} · ` : ""}${formatNumber(d)}D · ${formatNumber(y)}Y · ${formatNumber(b)}B</div>
        </div>
      `;
    }

    function countLegendHtml() {
      return `
        <div class="chart-legend">
          <span class="legend-pill"><i class="legend-dot correct"></i>Doğru</span>
          <span class="legend-pill"><i class="legend-dot wrong"></i>Yanlış</span>
          <span class="legend-pill"><i class="legend-dot blank"></i>Boş</span>
        </div>
      `;
    }

    function percentWidth(value, total) {
      if (!total || !isFiniteNumber(value)) return 0;
      return Math.max(0, Math.min(100, (value * 100) / total));
    }

    function buildSubjectDeltaCards(snapshots, subjects) {
      const cards = subjects.map((subject) => {
        const { first, latest, delta } = subjectProgress(snapshots, subject);
        if (!isFiniteNumber(first)) return "";
        return `
          <div class="subject-delta-card">
            <span>${escapeHtml(subject)}</span>
            <strong>${isFiniteNumber(delta) ? `${formatPercent(first)} → ${formatPercent(latest)}` : formatPercent(first)}</strong>
            <b class="${deltaClass(delta)}">${isFiniteNumber(delta) ? formatPercentDelta(delta) : "Tek sonuç"}</b>
          </div>
        `;
      }).filter(Boolean);
      return cards.length ? `<div class="subject-delta-grid">${cards.join("")}</div>` : "";
    }

    function shortExamLabel(exam) {
      const name = cleanName(exam?.name || "Deneme");
      return name.length > 16 ? examNumber(exam)?.label || truncateLabel(name, 16) : name;
    }

    function truncateLabel(text, limit) {
      return text.length > limit ? `${text.slice(0, Math.max(1, limit - 1))}…` : text;
    }

    // Sınavın kendi numarasını adından okur ("11. Hafta Haftalık Değerlendirme" → 11).
    // Sınıf düzeyi, dönem, yıl, tarih ve soru sayısı sınav numarası sayılmaz.
    function examNumber(exam) {
      const name = cleanName(exam?.name || '').toLocaleLowerCase('tr-TR')
        .replace(/\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g, ' ')
        .replace(/(?<!\d)(?:19|20)\d{2}(?!\d)/g, ' ')
        .replace(/(?<!\d)\d{1,2}\s*[-/]\s*[a-zçğıöşü](?![a-zçğıöşü])/g, ' ')
        .replace(/(?:\d{1,2}[.]?[-–/])?\d+\s*[.]?\s*(?:sınıf|sinif|dönem|ünite|tema|yıl|soru|puan|dakika|dk)/g, ' ');
      const kinds = [['deneme', 'Deneme'], ['sınav', 'Sınav'], ['yazılı', 'Yazılı'], ['test', 'Test'], ['hafta(?!l)', 'Hafta'], ['değerlendirme', 'Sınav']];
      for (const [word, title] of kinds) {
        const match = name.match(new RegExp(`(?<!\\d)(\\d{1,3})\\s*[.]?\\s*${word}`)) ||
          name.match(new RegExp(`${word}[^\\d]{0,20}(\\d{1,3})(?!\\d)`));
        if (match) return { number: Number(match[1]), label: `${Number(match[1])}. ${title}` };
      }
      const numbers = name.match(/\d+/g) || [];
      return numbers.length === 1 && numbers[0].length <= 3
        ? { number: Number(numbers[0]), label: `${Number(numbers[0])}. Sınav` } : null;
    }

    // Seçim sırası hiçbir zaman sınav numarası gibi yazılmaz; numarası olmayan sınav adıyla görünür.
    function trendExamLabels(exams, spacing) {
      const room = Math.min(exams.length > 1 ? 24 : 60, Math.floor(spacing / 7.2));
      const names = exams.map(exam => cleanName(exam?.name || 'Deneme'));
      const numbers = exams.map(examNumber);
      if (names.every(name => name.length <= room)) return names;
      const roomy = numbers.every(item => !item || item.label.length <= room);
      return names.map((name, index) => {
        if (numbers[index]) return roomy ? numbers[index].label : String(numbers[index].number);
        return name.length <= room ? name : room >= 4 ? truncateLabel(name, room) : '';
      });
    }

    function subjectProgress(snapshots, subject) {
      const values = snapshots.map(item => subjectValue(item.result.subjects, subject)?.percent).filter(isFiniteNumber);
      const first = values[0] ?? null;
      const latest = values.at(-1) ?? null;
      return { first, latest, delta: values.length > 1 ? valueDelta(latest, first) : null };
    }

    function formatPercentDelta(value) {
      if (!isFiniteNumber(value)) return "-";
      const sign = value > 0 ? "+" : "";
      return `${sign}${formatNumber(value)} puan`;
    }

    function deltaClass(value) {
      if (!isFiniteNumber(value) || Math.abs(value) < .5) return "status-mid";
      return value > 0 ? "status-high" : "status-low";
    }

    function valueDelta(next, previous) {
      return isFiniteNumber(next) && isFiniteNumber(previous) ? next - previous : null;
    }

    function projectReportResult(exam, result, selected = []) {
      if (!result || typeof result !== 'object') return null;
      const entries = Object.entries(result.subjects || {});
      if (entries.length && !entries.some(([,item])=>item && ['d','y','b'].every(key=>Number.isSafeInteger(item[key])&&item[key]>=0) && item.d+item.y+item.b>0)) return null;
      const keys = new Set(selected.map(normalize));
      if (!selected.length || entries.every(([name]) => keys.has(normalize(name)))) {
        if (isFiniteNumber(result.total?.percent) && result.total.percent >= 0 && result.total.percent <= 100) return result;
      }
      const subjects = Object.fromEntries(entries.filter(([name,item]) => (!selected.length || keys.has(normalize(name))) && item && ['d','y','b'].every(k => Number.isSafeInteger(item[k]) && item[k] >= 0) && item.d+item.y+item.b>0));
      if (!Object.keys(subjects).length) return null;
      const options = normalizeScoringOptions(exam.scoring);
      options.subjectPoints = Object.fromEntries(Object.entries(options.subjectPoints).filter(([name]) => Object.keys(subjects).some(subject => normalize(subject) === normalize(name))));
      const projected = makeResult(subjects, options);
      return isFiniteNumber(projected.total.percent) ? projected : null;
    }

    function subjectValue(subjects, name) {
      if (!subjects) return undefined;
      if (Object.hasOwn(subjects,name)) return subjects[name];
      const key = Object.keys(subjects).find(key=>normalize(key)===normalize(name));
      return key === undefined ? undefined : subjects[key];
    }

    function classResultRows(exam, selected = []) {
      if (!exam || exam.classId !== state.activeClassId) return [];
      return activeStudents().map(student => ({ student, result: projectReportResult(exam, exam.results?.[student.id], selected) })).filter(item => item.result);
    }

    function classAnalysis(exams = selectedExamSet(), selected = selectedSubjects()) {
      const own = exams.filter(exam => exam.classId === state.activeClassId).slice().sort((a,b) => `${a.date || ''} ${a.name}`.localeCompare(`${b.date || ''} ${b.name}`, 'tr'));
      const snapshots = own.map(exam => {
        const rows = classResultRows(exam, selected);
        const mean = average(rows.map(item => item.result.total.percent));
        const sums = rows.reduce((sum,{result}) => {for(const k of ['d','y','b','net']) if(isFiniteNumber(result.total[k])) sum[k] += result.total[k];return sum;},{d:0,y:0,b:0,net:0});
        return {exam, rows, percent:mean, classAverage:mean, ...sums};
      });
      const entriesByStudent = new Map();
      snapshots.forEach(snapshot=>snapshot.rows.forEach(row=>{
        if (!entriesByStudent.has(row.student.id)) entriesByStudent.set(row.student.id,[]);
        entriesByStudent.get(row.student.id).push({exam:snapshot.exam,result:row.result});
      }));
      const students = activeStudents().map(student => {
        const entries = entriesByStudent.get(student.id) || [];
        return {student, entries, percent:average(entries.map(entry => entry.result.total.percent))};
      });
      const names = [...new Map(snapshots.flatMap(snapshot=>snapshot.rows.flatMap(row=>Object.keys(row.result.subjects || {}))).map(name=>[normalize(name),name])).values()];
      const subjects = names.map(name => {
        const perExam = snapshots.map(snapshot => average(snapshot.rows.map(({result}) => subjectValue(result.subjects,name)?.percent).filter(isFiniteNumber)));
        const results = snapshots.flatMap(snapshot => snapshot.rows.map(row => subjectValue(row.result.subjects,name)).filter(Boolean));
        return {name,percent:average(perExam.filter(isFiniteNumber)),count:results.filter(item => isFiniteNumber(item.percent)).length,...results.reduce((sum,item) => {for(const k of ['d','y','b']) if(isFiniteNumber(item[k]))sum[k]+=item[k];return sum;},{d:0,y:0,b:0})};
      }).filter(item => isFiniteNumber(item.percent));
      return {snapshots,students,subjects,percent:average(snapshots.map(item=>item.percent).filter(isFiniteNumber)),resultCount:snapshots.reduce((sum,item)=>sum+item.rows.length,0)};
    }

    function renderAnalysisOverview() {
      if (!els.analysisOverview) return;
      const data = classAnalysis();
      const scored = data.students.filter(item => isFiniteNumber(item.percent));
      els.analysisClassLabel.textContent = classLabel(activeClass());
      els.analysisOverview.innerHTML = [
        ['Sınıf başarı ortalaması',formatPercent(data.percent),'Seçili sınavların ortalaması'],
        ['Sınav',data.snapshots.length,`${activeExams().length} kayıtlı sınav`],
        ['Sonucu bulunan öğrenci',`${scored.length} / ${data.students.length}`,'Seçili sınavlarda'],
        ['Geçerli sonuç',data.resultCount,'Eksik sonuçlar ortalamaya katılmaz']
      ].map(([label,value,detail]) => `<div class="analysis-metric"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(detail)}</small></div>`).join('');
    }

    function buildClassAnalysisReport() {
      const data = classAnalysis();
      els.reportCard.className = 'report-card class-analysis-report';
      if (!data.resultCount) {els.reportCard.innerHTML='<div class="empty">Seçili sınıf ve sınavlarda analiz edilecek geçerli sonuç yok.</div>';return;}
      const target = Math.max(0,Math.min(100,Number(els.analysisTarget?.value) || 0));
      const scored = data.students.filter(item => isFiniteNumber(item.percent));
      const bands = [[0,50,'0–49','#b85e58'],[50,70,'50–69','#c28c35'],[70,85,'70–84','#3a91aa'],[85,101,'85–100','#258579']];
      const support = scored.filter(item => item.percent < target).length;
      els.reportCard.innerHTML = `<article data-class-analysis="${escapeHtml(state.activeClassId)}">
        <div class="report-header"><div><h2>${escapeHtml(activeClass()?.name || 'Sınıfım')}</h2><p>Sınıf Analiz Raporu · ${data.snapshots.length} sınav</p><p>${escapeHtml(state.teacher?.schoolName || '')} · ${escapeHtml(activeClass()?.teacherName || state.teacher?.name || '')}</p></div><div class="analysis-report-score"><strong>${formatPercent(data.percent)}</strong><span>Sınıf ortalaması</span></div></div>
        <div class="analysis-summary-line"><span>${scored.length} / ${data.students.length} öğrenci</span><span>${data.resultCount} geçerli sonuç</span><span>Hedef: %${target}</span><span>Hedefin altında: ${support} öğrenci</span></div>
        <section class="analysis-section"><h3>Sınavlara Göre Sınıf Başarısı</h3>${analysisTrendChart(data.snapshots,true)}<p class="analysis-caption">Her sınavda yalnız bu sınıfın geçerli öğrenci sonuçları kullanılır. Genel başarı, seçili sınav ortalamalarının aritmetik ortalamasıdır. Sonucu bulunmayan öğrenciler sıfır sayılmaz.</p></section>
        <section class="analysis-section"><h3>Başarı Dağılımı</h3><div class="analysis-distribution">${bands.map(([min,max,label,color])=>{
          const count = scored.filter(item => item.percent >= min && item.percent < max).length;
          return `<div class="analysis-band" style="--band:${color}"><span>%${label}</span><strong>${count}</strong><div class="analysis-bar" aria-hidden="true"><i style="width:${percentWidth(count, scored.length)}%"></i></div><small>Öğrenci · ${formatPercent(percentWidth(count, scored.length))} sınıf payı</small></div>`;
        }).join('')}</div></section>
        ${showSubjectDetails() && data.subjects.length ? `<section class="analysis-section"><h3>Ders Bazında Sınıf Analizi</h3>${data.subjects.map(item=>`<div class="analysis-subject"><div><strong>${escapeHtml(item.name)}</strong><small>${item.count} ders sonucu · ${item.d} D / ${item.y} Y / ${item.b} B</small></div><div class="analysis-bar"><i style="width:${clampPercent(item.percent)}%"></i></div><strong>${formatPercent(item.percent)}</strong></div>`).join('')}</section>` : ''}
        <section class="analysis-section"><h3>Sınav Bazında Katılım ve Başarı</h3><div class="table-wrap"><table class="report-table"><thead><tr><th>Sınav</th><th>Tarih</th><th>Katılım</th><th>Sonuç yok</th><th>Sınıf Ort.</th><th>En düşük</th><th>En yüksek</th></tr></thead><tbody>${data.snapshots.map(item=>`<tr><td>${escapeHtml(item.exam.name)}</td><td>${formatDate(item.exam.date)}</td><td>${item.rows.length} / ${data.students.length}</td><td>${data.students.length-item.rows.length}</td><td><strong>${formatPercent(item.percent)}</strong></td><td>${item.rows.length?formatPercent(Math.min(...item.rows.map(row=>row.result.total.percent))):'—'}</td><td>${item.rows.length?formatPercent(Math.max(...item.rows.map(row=>row.result.total.percent))):'—'}</td></tr>`).join('')}</tbody></table></div></section>
        ${els.analysisStudentNames?.checked ? `<section class="analysis-section"><h3>Öğrenci Bazında Sınav Özeti</h3><div class="table-wrap"><table class="report-table"><thead><tr><th>Öğrenci</th><th>Okul no</th><th>Sonuç</th><th>Ortalama</th><th>Sınıf farkı</th><th>Hedef</th></tr></thead><tbody>${data.students.map(item=>`<tr><td>${escapeHtml(fullName(item.student))}</td><td>${escapeHtml(item.student.schoolNo || '—')}</td><td>${item.entries.length} / ${data.snapshots.length}</td><td>${formatPercent(item.percent)}</td><td>${formatPercentDelta(valueDelta(item.percent,data.percent))}</td><td>${!isFiniteNumber(item.percent)?'Sonuç yok':item.percent>=target?'Hedefe ulaştı':'Destek planı'}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
        ${reportFooterHtml()}</article>`;
    }

    function analysisTrendChart(snapshots, classOnly = false, pointScale = null) {
      if (!snapshots.length) return '';
      return `<div class="analysis-chart-scroll" tabindex="0" role="group" aria-label="${pointScale ? 'Puan grafiği' : 'Başarı grafiği'} · ${snapshots.length} sınav">${buildComparisonTrendChart(snapshots,classOnly,pointScale)}</div>`;
    }

    function buildReport() {
      const type = els.reportType?.value || "academic";
      if (els.reportTopicBtn) els.reportTopicBtn.hidden = !['academic', 'comparison'].includes(type) ||
        (type === 'academic' && reportBookMode() === 'books') ||
        !reportTopicExams(els.reportStudent.value, selectedExamSet()).length;
      renderAnalysisOverview();
      if (type === 'development') return window.KemalAgendaDevelopmentUI?.buildReport();
      if (type === 'classAnalysis') return buildClassAnalysisReport();
      if (type === "classList") return buildClassListReport();
      if (type === "rankingList") return buildRankingListReport();
      if (type === 'itemAnalysis') return buildItemAnalysisReport();
      if (type === "meetings") return buildMeetingReport();
      if (type === "studentSummary") return buildStudentSummaryReport();
      const students = els.reportStudent.value === '__all__' ? activeStudents() : activeStudents().filter(student => student.id === els.reportStudent.value);
      els.reportCard.className = 'report-card';
      if (!students.length || (!selectedExamSet().length && !(type === 'academic' && reportBookMode() !== 'academic'))) {
        els.reportCard.innerHTML = `<div class="empty">Karne için öğrenci ve en az bir sınav seçin.</div>`;
        return;
      }
      els.reportCard.innerHTML = students.map(student => `<article class="student-report-page" data-report-student="${escapeHtml(student.id)}">${type === 'comparison' ? comparisonReportHtml(student) : academicReportHtml(student)}</article>`).join('');
    }

    const reportTopicLimit = 16;
    const feedbackCountKeys = ['d', 'y', 'b'];

    function feedbackQuestionCount(item) {
      if (!item || !feedbackCountKeys.every(key => Number.isSafeInteger(item[key]) && item[key] >= 0)) return 0;
      const count = item.d + item.y + item.b;
      return Number.isSafeInteger(count) ? count : 0;
    }

    function reportTopicExams(studentId, exams = activeExams()) {
      if (!studentId || studentId === '__all__' || !state.students.some(student => student.id === studentId && student.classId === state.activeClassId)) return [];
      return exams.filter(exam => exam.classId === state.activeClassId &&
        Object.values(exam.results?.[studentId]?.subjects || {}).some(feedbackQuestionCount));
    }

    function topicCountSignature(item) {
      return feedbackCountKeys.map(key => item[key]).join('/');
    }

    function validateReportTopics(rows, subjectResult) {
      const seen = new Set();
      const sums = { d: 0, y: 0, b: 0 };
      if (!feedbackQuestionCount(subjectResult) || !Array.isArray(rows) || rows.length > reportTopicLimit) return 'Geçerli bir ders sonucu seçin.';
      for (const row of rows) {
        const name = typeof row?.name === 'string' ? cleanName(row.name) : '';
        const key = normalize(name);
        if (!key || name.length > 100 || !feedbackQuestionCount(row)) return 'Her konuya ad ve en az bir soruyu gösteren D/Y/B değerleri girin. Sıfır olan alanlara 0 yazın.';
        if (seen.has(key)) return 'Aynı konuyu bir kez ekleyin.';
        seen.add(key);
        feedbackCountKeys.forEach(metric => { sums[metric] += row[metric]; });
      }
      if (feedbackCountKeys.some(key => sums[key] > subjectResult[key])) return 'Konu toplamları, dersteki doğru, yanlış veya boş sayısını ayrı ayrı aşamaz.';
      return '';
    }

    function verifiedReportTopics(exam, studentId, subject, result) {
      if (!feedbackQuestionCount(result)) return [];
      const entry = subjectValue(exam.topicEvidence?.[studentId], subject);
      if (entry?.basis === topicCountSignature(result) && !validateReportTopics(entry.rows, result)) return entry.rows;
      // Elle konu girilmemişse, cevap anahtarındaki isteğe bağlı kazanımlardan otomatik konu sonucu çıkar.
      const auto = opticalTopicRows(exam, studentId, subject);
      return auto.length && !validateReportTopics(auto, result) ? auto : [];
    }

    function opticalTopicRows(exam, studentId, subject) {
      const analysis = window.KemalSinavAnaliz;
      const sheet = exam?.answerSheet;
      if (!analysis || !sheet?.topics) return [];
      const key = subjectValue(sheet.keys, subject);
      const topics = subjectValue(analysis.normalizeTopics(sheet.topics, sheet.keys) || {}, subject);
      const answer = subjectValue(sheet.answers?.[studentId], subject);
      if (typeof key !== 'string' || !topics || typeof answer !== 'string') return [];
      return analysis.topicRows(key, topics, answer)
        .sort((a, b) => (b.d + b.y + b.b) - (a.d + a.y + a.b))
        .slice(0, reportTopicLimit)
        .map(({ name, d, y, b }) => ({ name, d, y, b }));
    }

    function openReportTopics() {
      const student = activeStudents().find(item => item.id === els.reportStudent.value);
      const exams = reportTopicExams(student?.id, selectedExamSet());
      if (!exams.length) return;
      els.reportTopicExam.innerHTML = exams.map(exam => `<option value="${escapeHtml(exam.id)}">${escapeHtml(exam.name)} · ${formatDate(exam.date)}</option>`).join('');
      els.reportTopicStudent.textContent = fullName(student);
      reportTopicDraft = { studentId: student.id, classId: state.activeClassId, owner: cloudSync.userId };
      renderReportTopicEditor(true);
      els.reportTopicDialog.showModal();
    }

    function closeReportTopics() {
      if (reportTopicDraft?.dirty && !confirm('Kaydedilmeyen konu değişikliklerinden vazgeçilsin mi?')) return;
      reportTopicDraft = null;
      els.reportTopicDialog.close();
    }

    function switchReportTopicSelection(examChanged) {
      const draft = reportTopicDraft;
      if (!draft) return;
      if (draft.dirty && !confirm('Kaydedilmeyen konu değişikliklerinden vazgeçilsin mi?')) {
        els.reportTopicExam.value = draft.examId;
        els.reportTopicSubject.value = draft.subject;
        return;
      }
      renderReportTopicEditor(examChanged);
    }

    function reportTopicExamForDraft() {
      const draft = reportTopicDraft;
      return draft && draft.classId === state.activeClassId && draft.owner === cloudSync.userId
        ? reportTopicExams(draft.studentId).find(exam => exam.id === els.reportTopicExam.value) : null;
    }

    function renderReportTopicEditor(examChanged) {
      const draft = reportTopicDraft;
      const exam = reportTopicExamForDraft();
      const results = exam?.results[draft.studentId]?.subjects || {};
      if (examChanged) els.reportTopicSubject.innerHTML = Object.keys(results).filter(key => feedbackQuestionCount(results[key]))
        .map(key => `<option value="${escapeHtml(key)}">${escapeHtml(key)}</option>`).join('');
      const subject = els.reportTopicSubject.value;
      const result = Object.hasOwn(results, subject) ? results[subject] : null;
      els.reportTopicRows.replaceChildren();
      els.reportTopicError.textContent = '';
      els.reportTopicTotals.textContent = result ? `Ders toplamı: ${result.d} doğru · ${result.y} yanlış · ${result.b} boş` : 'Ders sonucu bulunamadı.';
      draft.examId = exam?.id;
      draft.subject = subject;
      draft.basis = result ? topicCountSignature(result) : '';
      draft.source = JSON.stringify(subjectValue(exam?.topicEvidence?.[draft.studentId], subject) || null);
      const entries = exam ? verifiedReportTopics(exam, draft.studentId, subject, result) : [];
      if (draft.source !== 'null' && !entries.length) els.reportTopicError.textContent = 'Ders sonucu değiştiği için önceki konu verisi karnede kullanılmıyor. Güncel sonuçlara göre yeniden girin.';
      if (entries.length) entries.forEach(addReportTopicRow);
      else addReportTopicRow();
      draft.dirty = false;
    }

    function addReportTopicRow(item = {}) {
      const list = els.reportTopicRows;
      if (list.children.length >= reportTopicLimit) return;
      const row = document.createElement('div');
      row.className = 'report-topic-row';
      row.innerHTML = `<label>Konu<input data-topic-name maxlength="100" value="${escapeHtml(item.name || '')}"></label>
        ${feedbackCountKeys.map((key, index) => `<label>${['Doğru','Yanlış','Boş'][index]}<input data-topic-count="${key}" type="number" min="0" step="1" value="${escapeHtml(item[key] ?? '')}"></label>`).join('')}
        <button class="icon-btn" type="button" aria-label="Konu satırını kaldır" title="Konu satırını kaldır">×</button>`;
      row.querySelector('button').addEventListener('click', () => {
        row.remove();
        reportTopicDraft.dirty = true;
        els.addReportTopic.disabled = false;
      });
      list.appendChild(row);
      els.addReportTopic.disabled = list.children.length >= reportTopicLimit;
      if (!item.name) row.querySelector('[data-topic-name]').focus();
    }

    function saveReportTopics(event) {
      event.preventDefault();
      const draft = reportTopicDraft;
      const exam = reportTopicExamForDraft();
      const result = exam?.results[draft.studentId]?.subjects?.[draft.subject];
      if (!result || exam.id !== draft.examId || topicCountSignature(result) !== draft.basis ||
        JSON.stringify(subjectValue(exam.topicEvidence?.[draft.studentId], draft.subject) || null) !== draft.source) {
        els.reportTopicError.textContent = 'Sınav sonucu veya konu kaydı değişti. Pencereyi kapatıp yeniden açın.';
        return;
      }
      const rows = Array.from(els.reportTopicRows.children).flatMap(row => {
        const name = cleanName(row.querySelector('[data-topic-name]').value);
        const values = feedbackCountKeys.map(key => row.querySelector(`[data-topic-count="${key}"]`).value);
        return name || values.some(Boolean) ? [{ name, ...Object.fromEntries(feedbackCountKeys.map((key, index) => [key, examCountValue(values[index])])) }] : [];
      });
      const error = validateReportTopics(rows, result);
      els.reportTopicError.textContent = error;
      if (error) return;
      const previous = exam.topicEvidence;
      const entries = Object.fromEntries(Object.entries(previous?.[draft.studentId] || {}).filter(([key]) => normalize(key) !== normalize(draft.subject)));
      exam.topicEvidence = { ...previous, [draft.studentId]: rows.length
        ? { ...entries, [draft.subject]: { basis: draft.basis, rows } } : entries };
      if (!Object.keys(exam.topicEvidence[draft.studentId]).length) delete exam.topicEvidence[draft.studentId];
      if (!saveState()) {
        if (previous) exam.topicEvidence = previous; else delete exam.topicEvidence;
        els.reportTopicError.textContent = 'Konu sonuçları kaydedilemedi; girişleriniz korunuyor.';
        return;
      }
      reportTopicDraft = null;
      els.reportTopicDialog.close();
      buildReport();
      toast('Konu sonuçları kaydedildi.');
    }

    function academicReportHtml(student) {
      const subjects = selectedSubjects();
      const exams = selectedExamSet().filter(exam => projectReportResult(exam, exam.results?.[student.id], subjects));
      const mode = reportBookMode();
      const books = mode === 'academic' ? [] : bookHistory(student.id, mode === 'combined');
      if (mode === 'books' || !exams.length) {
        if (!books.length) return `<div class="empty">${escapeHtml(fullName(student))}: ${mode === 'academic' ? 'seçili sınavlarda kayıtlı sonuç yok.' : 'bu karneye eklenebilecek kitap sonucu yok.'}</div>`;
        const latest = books.at(-1), latestResult = bookResult(latest, student.id).total, latestStats = bookClassStats(latest);
        return `<header class="book-report-cover"><div class="book-cover-copy"><span class="book-kicker">OKUMA KURDU KARNESİ</span><h2>${escapeHtml(fullName(student))}</h2><p>${escapeHtml(activeClass()?.name || '')} · ${escapeHtml(state.teacher?.schoolName || '')} · ${formatDate(latest.date)}</p><strong>${escapeHtml(latest.name)}</strong></div><div class="report-photo book-cover-photo">${avatarHtml(student)}</div></header>
          <div class="book-cover-stats"><div><span>Son kitap başarısı</span><strong>${formatPercent(latestResult.percent)}</strong></div><div><span>Sınıf ortalaması</span><strong>${formatPercent(latestStats.count > 1 ? latestStats.average : null)}</strong></div><div><span>Sınıf sırası</span><strong>${latestStats.count > 1 && latestStats.rankFor(student.id) ? `${latestStats.rankFor(student.id)} / ${latestStats.count}` : 'Veri bekleniyor'}</strong></div></div>
          ${bookReportSections(books, student.id)}${reportFooterHtml()}`;
      }

      const report = aggregateStudentReport(student.id, exams, subjects);
      const currentClass = activeClass();
      const teacherName = currentClass?.teacherName || state.teacher?.name || "Kemal Öğretmen";
      const title = exams.length > 1 ? "Akademik İzleme Karnesi" : exams[0].name;
      const scope = exams.length === 1 ? (exams[0].scope || "class") : "mixed";
      const scopeText = scope === "mixed" ? "Genel" : scopeLabel(scope);
      const averageLabel = averageScopeLabel(scope);
      const rankScopeText = scope === "class" ? "Sınav" : scopeText;
      const ranking = buildRankingSummary(student.id, exams);
      const showRankingBlock = ranking.allowed && selectedReportCoversAllSubjects(exams, subjects);
      const latest = exams.slice().sort(compareFeedbackExams).at(-1);
      const feedback = feedbackReportHtml(student, latest, activeExams(), subjects, showSubjectDetails());
      const comboChart = buildSubjectComparisonBars(report.subjects, averageLabel);
      const rows = report.subjects.map((item) => {
        const status = compareStatus(item.percent, item.classAverage);
        const generalStatus = compareStatus(item.percent, item.generalAverage);
        return `
          <tr>
            <td><strong>${escapeHtml(item.name)}</strong></td>
            <td>${escapeHtml(item.d)}</td>
            <td>${escapeHtml(item.y)}</td>
            <td>${escapeHtml(item.b)}</td>
            <td>${formatNet(item.net)}</td>
            <td class="${status.className}">${formatPercent(item.percent)}</td>
            <td>${formatPercent(item.classAverage)}</td>
            <td>${formatPercent(item.generalAverage)}</td>
            <td class="${status.className}">${status.label}</td>
            <td class="${generalStatus.className}">${generalStatus.label}</td>
          </tr>
        `;
      }).join("");
      const totalStatus = compareStatus(report.total.percent, report.total.classAverage);
      const totalGeneralStatus = compareStatus(report.total.percent, report.total.generalAverage);

      return `
        <div class="report-header">
          <div>
            <h2>${escapeHtml(fullName(student))}</h2>
            <p>${escapeHtml(title)} · ${escapeHtml(currentClass?.name || "")} · ${formatDate(exams[0].date)}${exams.length > 1 ? ` / ${exams.length} sınav` : ""}</p>
            ${exams.length > 1 ? `<p>Denemeler: ${exams.map(exam => escapeHtml(exam.name)).join(' · ')}</p>` : ''}
            <p>${escapeHtml(state.teacher?.schoolName || "")} ${state.teacher?.schoolName ? "·" : ""} ${escapeHtml(teacherName)}</p>
          </div>
          <div class="report-photo">${avatarHtml(student)}</div>
        </div>
        <div class="report-kpis">
          <div class="report-kpi"><span>Toplam Doğru</span><b>${escapeHtml(report.total.d)}</b></div>
          <div class="report-kpi"><span>Toplam Yanlış</span><b>${escapeHtml(report.total.y)}</b></div>
          <div class="report-kpi"><span>Toplam Boş</span><b>${escapeHtml(report.total.b)}</b></div>
          <div class="report-kpi"><span>Başarı</span><b class="${totalStatus.className}">${formatPercent(report.total.percent)}</b></div>
        </div>
        <div class="comparison-grid">
          <div class="comparison-card">
            <span>Öğrenci Başarısı</span>
            <b class="${totalStatus.className}">${formatPercent(report.total.percent)}</b>
            <div class="progress-bar"><div class="progress-fill" style="width:${clampPercent(report.total.percent)}%"></div></div>
          </div>
          <div class="comparison-card">
            <span>Sınıf Ortalaması</span>
            <b>${formatPercent(report.total.classAverage)}</b>
            <div class="progress-bar"><div class="progress-fill" style="width:${clampPercent(report.total.classAverage)}%"></div></div>
          </div>
          <div class="comparison-card">
            <span>${escapeHtml(averageLabel)}</span>
            <b>${formatPercent(report.total.generalAverage)}</b>
            <div class="progress-bar"><div class="progress-fill" style="width:${clampPercent(report.total.generalAverage)}%"></div></div>
          </div>
        </div>
        ${showRankingBlock ? `
          <div class="ranking-grid">
            <div class="ranking-card"><span>Sınıf Sırası</span><b>${escapeHtml(ranking.classRank || "-")} / ${escapeHtml(ranking.classTotal || "-")}</b></div>
            <div class="ranking-card"><span>${escapeHtml(rankScopeText)} Sırası</span><b>${escapeHtml(ranking.generalRank || "-")} / ${escapeHtml(ranking.generalTotal || "-")}</b></div>
            <div class="ranking-card"><span>Başarı Puanı</span><b>${formatScore(ranking.score, ranking.maxScore)}</b></div>
          </div>
        ` : ""}
        ${showSubjectDetails() && rows ? `<h3 class="report-section-title">Ders Başarı Grafiği</h3>
        <div class="chart-panel">
          ${comboChart}
        </div>
        <h3 class="report-section-title">Doğru-Yanlış-Boş Dağılımı</h3>
        <div class="chart-panel">
          <div class="chart-panel-title"><strong>Derslerde cevap dağılımı</strong><span>Eksiklerin nereden geldiğini gösterir</span></div>
          ${buildSubjectStackedBars(report.subjects)}
        </div>` : ""}
        <h3 class="report-section-title">Ders Ders Analiz</h3>
        <div class="table-wrap">
          <table class="report-table">
            <thead>
              <tr><th>Ders</th><th>Doğru</th><th>Yanlış</th><th>Boş</th><th>Net</th><th>Başarı</th><th>Sınıf Ort.</th><th>${escapeHtml(averageLabel)}</th><th>Sınıf Kıyas</th><th>Genel Kıyas</th></tr>
            </thead>
            <tbody>
              ${rows || `<tr><td colspan="10">Seçili derslerde veri yok.</td></tr>`}
              <tr>
                <td><strong>TOPLAM</strong></td>
                <td><strong>${escapeHtml(report.total.d)}</strong></td>
                <td><strong>${escapeHtml(report.total.y)}</strong></td>
                <td><strong>${escapeHtml(report.total.b)}</strong></td>
                <td><strong>${formatNet(report.total.net)}</strong></td>
                <td class="${totalStatus.className}"><strong>${formatPercent(report.total.percent)}</strong></td>
                <td><strong>${formatPercent(report.total.classAverage)}</strong></td>
                <td><strong>${formatPercent(report.total.generalAverage)}</strong></td>
                <td class="${totalStatus.className}"><strong>${totalStatus.label}</strong></td>
                <td class="${totalGeneralStatus.className}"><strong>${totalGeneralStatus.label}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
        ${feedback}
        ${books.length ? bookReportSections(books, student.id, report.total.percent) : ''}
        ${reportFooterHtml()}
      `;
    }

    function aggregateStudentReport(studentId, exams, selected) {
      const subjectMap = new Map();
      let total = { d: 0, y: 0, b: 0, net: 0, percent: null, classAverage: null, generalAverage: null };
      const allSubjects = Array.from(new Set(exams.flatMap((exam) => exam.subjects || [])));
      const subjectsToUse = [...new Map((selected.length ? selected : allSubjects).map(name=>[normalize(name),name])).values()];
      const totalPercentSamples = [];
      subjectsToUse.forEach((subject) => subjectMap.set(subject, { name: subject, d: 0, y: 0, b: 0, net: 0, percentSamples: [], classAverageSamples: [], generalAverageSamples: [] }));

      exams.forEach((exam) => {
        const result = projectReportResult(exam, exam.results?.[studentId], selected);
        if (isFiniteNumber(result?.total?.percent)) totalPercentSamples.push(result.total.percent);
        const averages = classAverages(exam);
        const generalAverages = participantAverages(exam);
        subjectsToUse.forEach((subject) => {
          const item = subjectValue(result?.subjects,subject);
          if (!isFiniteNumber(item?.percent)) return;
          const target = subjectMap.get(subject);
          target.d += item.d;
          target.y += item.y;
          target.b += item.b;
          target.net += isFiniteNumber(item.net) ? item.net : item.d;
          target.percentSamples.push(item.percent);
          if (isFiniteNumber(subjectValue(averages,subject))) target.classAverageSamples.push(subjectValue(averages,subject));
          if (isFiniteNumber(subjectValue(generalAverages,subject))) target.generalAverageSamples.push(subjectValue(generalAverages,subject));
        });
      });

      const subjects = Array.from(subjectMap.values()).map((item) => {
        const net = isFiniteNumber(item.net) ? item.net : item.d;
        item.percent = average(item.percentSamples);
        item.classAverage = average(item.classAverageSamples);
        item.generalAverage = average(item.generalAverageSamples);
        delete item.classAverageSamples;
        delete item.generalAverageSamples;
        delete item.percentSamples;
        total.d += item.d;
        total.y += item.y;
        total.b += item.b;
        total.net += net;
        return item;
      }).filter((item) => item.percent !== null);
      const totalDenom = total.d + total.y + total.b;
      total.percent = totalPercentSamples.length ? average(totalPercentSamples) : (totalDenom ? (total.net * 100) / totalDenom : null);
      total.classAverage = average(exams.map(exam=>average(classResultRows(exam, selected).map(row=>row.result.total.percent))).filter(isFiniteNumber));
      total.generalAverage = average(exams.map(exam=>totalParticipantAverage(exam, selected)).filter(isFiniteNumber));
      return { subjects, total };
    }

    function classAverages(exam) {
      const sums = {};
      const counts = {};
      const labels = {};
      classResultRows(exam).forEach(({result}) => {
        Object.entries(result.subjects || {}).forEach(([subject, item]) => {
          if (!isFiniteNumber(item.percent)) return;
          const key=normalize(subject);labels[key]=subject;
          sums[key] = (sums[key] || 0) + item.percent;
          counts[key] = (counts[key] || 0) + 1;
        });
      });
      return Object.fromEntries(Object.keys(sums).map((key) => [labels[key], sums[key] / counts[key]]));
    }

    function totalClassAverage(exam) {
      const scores = classResultRows(exam).map(({result}) => result.total?.percent).filter(isFiniteNumber);
      return average(scores);
    }

    function getExamParticipants(exam) {
      if (Array.isArray(exam.participants) && exam.participants.length) return exam.participants;
      return makeParticipantsFromResults(exam.results || {});
    }

    function participantAverages(exam) {
      const sums = {};
      const counts = {};
      const labels = {};
      getExamParticipants(exam).forEach((participant) => {
        Object.entries(participant.result?.subjects || {}).forEach(([subject, item]) => {
          if (!isFiniteNumber(item.percent)) return;
          const key=normalize(subject);labels[key]=subject;
          sums[key] = (sums[key] || 0) + item.percent;
          counts[key] = (counts[key] || 0) + 1;
        });
      });
      return Object.fromEntries(Object.keys(sums).map((key) => [labels[key], sums[key] / counts[key]]));
    }

    function totalParticipantAverage(exam, selected = []) {
      const scores = getExamParticipants(exam).map((participant) => projectReportResult(exam, participant.result, selected)?.total?.percent).filter(isFiniteNumber);
      return average(scores);
    }

    function buildRankingSummary(studentId, exams) {
      if (exams.length !== 1 || !exams[0].showRankings || examCategory(exams[0]) === 'individual') return { allowed: false };
      const exam = exams[0];
      const ownResult = exam.results?.[studentId];
      const ownScore = scoreForRanking(ownResult);
      if (!ownResult || !isFiniteNumber(ownScore)) return { allowed: false };
      const classScores = classResultRows(exam)
        .map(({student,result}) => ({ id:student.id, score: scoreForRanking(result) }))
        .filter((item) => isFiniteNumber(item.score));
      const generalScores = getExamParticipants(exam)
        .map((participant) => ({ id: participant.studentId || participant.id, score: scoreForRanking(participant.result), schoolNo: participant.schoolNo, name: participant.name }))
        .filter((item) => isFiniteNumber(item.score));
      return {
        allowed: true,
        score: ownScore,
        maxScore: ownResult.total?.maxScore || 100,
        classRank: rankInScores(classScores, ownScore),
        classTotal: classScores.length,
        generalRank: rankInScores(generalScores, ownScore),
        generalTotal: generalScores.length
      };
    }

    function scoreForRanking(result) {
      return isFiniteNumber(result?.total?.score) ? result.total.score : result?.total?.percent;
    }

    function rankInScores(scores, score) {
      const own = roundedRankScore(score);
      return scores.filter((item) => roundedRankScore(item.score) > own).length + 1;
    }

    function roundedRankScore(value) {
      return isFiniteNumber(value) ? Number(value.toFixed(1)) : -Infinity;
    }

    function compareFeedbackExams(a, b) {
      return (isDateKey(a.date) ? a.date : '').localeCompare(isDateKey(b.date) ? b.date : '') ||
        String(a.name || '').localeCompare(String(b.name || ''), 'tr') || String(a.id).localeCompare(String(b.id));
    }

    function feedbackPercent(item) {
      return isFiniteNumber(item?.percent) && item.percent >= 0 && item.percent <= 100 ? item.percent : null;
    }

    function feedbackSubjectSamples(result) {
      return new Map(Object.entries(result?.subjects || {}).flatMap(([name, item]) => {
        const count = feedbackQuestionCount(item);
        const percent = feedbackPercent(item);
        return count && percent !== null ? [[normalize(canonicalExamSubject(name)), { name, item, count, percent }]] : [];
      }));
    }

    function feedbackComparisonSignature(exam, samples) {
      const options = normalizeScoringOptions(exam.scoring);
      const weights = [...samples].sort(([a], [b]) => a.localeCompare(b)).map(([key, sample]) =>
        [key, options.pointTotal ? subjectPointFor(options, sample.name) || 0 : sample.count]);
      const total = weights.reduce((sum, entry) => sum + entry[1], 0);
      return JSON.stringify([options.penaltyDivisor, weights.map(([key, weight]) => [key, total ? (weight / total).toFixed(5) : ''])]);
    }

    function feedbackClassMean(exam, selected, signature, studentId, subjectKey = '') {
      let hasPeer = false;
      const scores = classResultRows(exam, selected).flatMap(({ student, result }) => {
        const samples = feedbackSubjectSamples(result);
        const score = subjectKey ? samples.get(subjectKey)?.percent :
          feedbackComparisonSignature(exam, samples) === signature ? feedbackPercent(result.total) : null;
        if (!isFiniteNumber(score)) return [];
        if (student.id !== studentId) hasPeer = true;
        return [score];
      });
      return hasPeer ? average(scores) : null;
    }

    function feedbackTrajectory(samples) {
      if (samples.length < 2) return { kind: 'first', delta: null, previousDelta: null };
      const values = samples.map(item => item.percent);
      const delta = values.at(-1) - values[0];
      const previousDelta = values.at(-1) - values.at(-2);
      const changes = values.slice(1).map((value, index) => value - values[index]);
      const fluctuated = changes.some(change => change >= 3) && changes.some(change => change <= -3);
      const kind = fluctuated ? 'variable' : delta >= 2.5 ? 'up' : delta <= -2.5 ? 'down' : 'steady';
      return { kind, delta, previousDelta };
    }

    function feedbackPoints(value) {
      return formatNumber(Math.abs(value)) + ' yüzde puan';
    }

    function feedbackBenchmark(value, mean) {
      if (!isFiniteNumber(mean)) return '';
      const gap = value - mean;
      return `Sınıf ortalaması ${formatPercent(mean)}; sonuç ${Math.abs(gap) < .5 ? 'ortalamaya yakın' : feedbackPoints(gap) + (gap > 0 ? ' üzerinde' : ' altında')}.`;
    }

    function feedbackCounts(item) {
      return `${item.d} doğru, ${item.y} yanlış ve ${item.b} boş`;
    }

    function feedbackTopicsSummary(topics, subjectCount) {
      if (!topics.length) return { note: 'Konu bazında sonuç girilmediği için bu yorum dersin toplamına dayanıyor.', focus: [] };
      const ordered = topics.slice().sort((a, b) => (b.y + b.b) - (a.y + a.b) || a.d / feedbackQuestionCount(a) - b.d / feedbackQuestionCount(b));
      const focus = ordered.filter(item => item.y || item.b).slice(0, 2);
      const strong = ordered.filter(item => feedbackQuestionCount(item) >= 2 && item.d / feedbackQuestionCount(item) >= .8)
        .sort((a, b) => b.d / feedbackQuestionCount(b) - a.d / feedbackQuestionCount(a) || b.d - a.d)[0];
      const describe = item => `“${item.name}” (${feedbackCounts(item)})`;
      const coverage = topics.reduce((sum, item) => sum + feedbackQuestionCount(item), 0);
      return {
        focus,
        note: [
          coverage < subjectCount ? `Konu kaydı ${subjectCount} sorunun ${coverage} tanesini kapsıyor.` : '',
          strong ? `${describe(strong)} bu sınavda güçlü bir örnek.` : '',
          focus.length ? `Önce ${focus.map(describe).join(' ve ')} sorularını gözden geçirmek yararlı olur.` :
            topics.every(item => item.d === feedbackQuestionCount(item)) ? 'Konu kaydı olan soruların tamamı doğru yanıtlanmış.' : ''
        ].filter(Boolean).join(' ')
      };
    }

    function feedbackPractice(subject, focus, item) {
      const worksOnBlanks = item && item.b > item.y;
      if (focus.length) {
        const topic = focus[0];
        return `Bu hafta iki kısa çalışmada “${topic.name}” konusundan bir örneği birlikte adım adım inceleyin. Ardından öğrenciniz benzer soruları önce kendi başına çözsün; ${topic.b > topic.y ? 'takıldığı soruda verilenleri işaretleyip ilk adımı yazsın' : 'yanlışında hangi adımı değiştirdiğini sözle anlatsın'}.`;
      }
      if (!item) return 'Soru kâğıdını öğretmeninizle birlikte inceleyip zorlanılan iki soruyu belirleyin. Bu hafta iki kısa çalışmada bu soruların benzerlerini çözün ve ilk çözümle karşılaştırın.';
      const key = normalize(subject);
      const strategies = {
        MATEMATIK: ['Verilenleri ve isteneni işaretleyip bir çizim veya işlemle ilk adımı yazsın.', 'Çözüm adımlarını sırayla yazıp sonucu farklı bir yolla kontrol etsin.'],
        TURKCE: ['Soru kökünü işaretleyip metinden cevaba dayanak olacak bir cümle seçsin.', 'Cevabını metindeki bir cümleyle açıklasın ve iki seçeneğin neden farklı olduğunu söylesin.'],
        INGILIZCE: ['Yönergedeki anahtar sözcüğü bulup bir örnekle eşleştirsin.', 'Yanlış çıkan sözcük veya ifadeyi yeni bir örnek cümlede kullansın.'],
        'FEN BILIMLERI': ['Görsel veya tablodaki verilen bilgiyi işaretleyip ne sorulduğunu kendi cümlesiyle söylesin.', 'Verilen gözlemle kendi cevabı arasındaki bağlantıyı bir cümleyle açıklasın.'],
        'HAYAT BILGISI': ['Soruya benzer bir günlük yaşam örneği kurup ilk adımı söylesin.', 'Doğru seçeneğin neden uygun olduğunu bir günlük yaşam örneğiyle anlatsın.'],
        'SOSYAL BILGILER': ['Verilen tarih, harita veya metinden cevaba dayanak olacak bilgiyi işaretlesin.', 'Cevabının dayandığı bilgiyi verilen kaynakta gösterip bir cümleyle açıklasın.'],
        'DIN KULTURU VE AHLAK BILGISI': ['Sorudaki ana kavramı bulup günlük yaşamdan bir örnek versin.', 'Örnekte geçen kavramı kendi sözleriyle tanımlayıp doğru seçenekle ilişkilendirsin.']
      };
      const step = Object.hasOwn(strategies, key) ? strategies[key][worksOnBlanks ? 0 : 1]
        : worksOnBlanks ? 'Sorunun ne istediğini kendi cümlesiyle söyleyip cevaplamak için ilk adımı yazsın.'
          : 'İlk cevabını çözümle karşılaştırıp değiştirdiği adımı açıklasın.';
      return `Bu hafta iki kısa çalışmada ${worksOnBlanks ? 'boş bırakılan' : 'yanlış yanıtlanan'} ${Math.min(2, (worksOnBlanks ? item.b : item.y) || 1)} soruyu yeniden ele alın. ${step} Sonra bir benzer soruyu yardımsız çözmesini isteyin.`;
    }

    function subjectFeedbackTarget(item, count, focus) {
      const target = Math.min(count, item.d + (count >= 16 && count - item.d >= 4 ? 2 : 1));
      const base = target > item.d
        ? `Sonraki değerlendirmede, benzer güçlükte ${count} soruda en az ${target} doğru (şimdi ${item.d}).`
        : `Sonraki değerlendirmede, benzer güçlükte ${count} soruda ${target} doğruyu korumak.`;
      const topic = focus[0];
      return topic ? `${base} Çalışma sonunda “${topic.name}” konusunda 5 benzer sorudan en az ${Math.min(5, Math.max(3, Math.floor(5 * topic.d / feedbackQuestionCount(topic)) + 1))} doğru.` : base;
    }

    function buildStudentFeedback(student, exam, history, selected, detailed) {
      const result = projectReportResult(exam, exam.results?.[student.id], selected);
      if (!result) return null;
      const current = feedbackSubjectSamples(result);
      const past = history.filter(other => other.classId === exam.classId && other.id !== exam.id && examCategory(other) === examCategory(exam) &&
        isDateKey(exam.date) && isDateKey(other.date) && other.date < exam.date)
        .slice().sort(compareFeedbackExams).map(other => {
          const outcome = projectReportResult(other, other.results?.[student.id], selected);
          return { exam: other, result: outcome, samples: feedbackSubjectSamples(outcome) };
        }).filter(item => item.result);
      const signature = feedbackComparisonSignature(exam, current);
      const percent = feedbackPercent(result.total);
      const comparable = past.filter(item => current.size && feedbackPercent(item.result.total) !== null &&
        feedbackComparisonSignature(item.exam, item.samples) === signature)
        .map(item => ({ exam: item.exam, percent: item.result.total.percent }));
      const trajectory = feedbackTrajectory([...comparable, { exam, percent }]);
      const classMean = feedbackClassMean(exam, selected, signature, student.id);
      const penalty = normalizeScoringOptions(exam.scoring).penaltyDivisor;
      const subjects = !detailed ? [] : [...current].map(([key, sample]) => {
        const { name, item, count, percent } = sample;
        const subject = canonicalExamSubject(name);
        const previous = past.filter(entry => normalizeScoringOptions(entry.exam.scoring).penaltyDivisor === penalty && examCategory(entry.exam) === examCategory(exam) && entry.samples.has(key))
          .map(entry => ({ exam: entry.exam, percent: entry.samples.get(key).percent }));
        const change = feedbackTrajectory([...previous, { exam, percent }]);
        const classAverage = feedbackClassMean(exam, [], '', student.id, key);
        const topics = feedbackTopicsSummary(verifiedReportTopics(exam, student.id, name, item), count);
        const pattern = item.d === count ? 'Bu sınavda dersin tüm sorularını doğru yanıtladı.'
          : item.y && item.y === item.b ? 'Yanlış ve boş sayısı eşit; ikisi de sonraki çalışma için ipucu veriyor.'
            : item.b > item.y ? 'Boşlar yanlışlardan fazla; boş bıraktığı sorulardan başlamak yararlı olabilir.'
              : !item.b ? 'Tüm soruları denedi; tekrar için yanlış yanıtlar üzerinden ilerleyebiliriz.'
                : 'Yanlışlar boşlardan fazla; yeniden çözerken ilk cevapla doğru çözümü karşılaştıralım.';
        const prior = previous.at(-1);
        const shift = prior ? `${formatDate(prior.exam.date)} tarihindeki ${formatPercent(prior.percent)} sonucuna göre ${Math.abs(change.previousDelta) < .5
          ? 'başarısı benzer düzeyde' : feedbackPoints(change.previousDelta) + (change.previousDelta > 0 ? ' yükseldi' : ' geriledi')}.` : '';
        const reasons = [
          percent < 70 ? 'başarı %70 çalışma eşiğinin altında' : '',
          isFiniteNumber(classAverage) && percent < classAverage - .5 ? 'sınıf ortalamasının altında' : '',
          change.previousDelta <= -2.5 ? 'önceki sonuca göre gerileme var' : '',
          topics.focus.some(topic => feedbackQuestionCount(topic) >= 2 && topic.d / feedbackQuestionCount(topic) < .7) ? 'kayıtlı konu sorularında tekrar gerekiyor' : ''
        ].filter(Boolean);
        return {
          subject, percent, classAverage, change, reasons,
          narrative: `${count} soruda ${feedbackCounts(item)} ile başarı ${formatPercent(percent)}. ${pattern}`,
          context: [feedbackBenchmark(percent, classAverage), shift].filter(Boolean).join(' '),
          topics: topics.note,
          action: reasons.length ? feedbackPractice(subject, topics.focus, item) : '',
          target: reasons.length ? subjectFeedbackTarget(item, count, topics.focus) : ''
        };
      });
      const studentName = cleanName(student.firstName) || fullName(student);
      const lead = `${studentName} için bu değerlendirmeye temel alınan sınav: ${exam.name || 'Sınav'} (${formatDate(exam.date)}). Başarı ${formatPercent(percent)}.`;
      const prior = comparable.at(-1);
      const priorClassMean = prior ? feedbackClassMean(prior.exam, selected, signature, student.id) : null;
      let trendNote = 'Önceki sınavlardan aynı ders dağılımı ve puanlama yapısıyla karşılaştırılabilir sonuç bulunmadığı için bu raporda genel değişim yorumu yapılmadı.';
      if (prior) {
        const label = {
          up: 'Süreçte genel yön yukarı.',
          down: 'Süreçte genel yön aşağı; sonucun hangi derslerde değiştiğini birlikte incelemek yararlı olur.',
          steady: 'Karşılaştırılabilir sonuçlar birbirine yakın.',
          variable: 'Sonuçlar dönem içinde hem yükseldi hem geriledi; tek bir sonuca bakarak karar vermeyelim.'
        }[trajectory.kind];
        const change = trajectory.previousDelta;
        trendNote = `${formatDate(prior.exam.date)} tarihindeki ${formatPercent(prior.percent)} sonucuna göre ${Math.abs(change) < .5 ? 'başarı benzer düzeyde' : feedbackPoints(change) + (change > 0 ? ' artış' : ' düşüş') + ' var'}. ${comparable.length + 1} karşılaştırılabilir sonuç: ${formatPercent(comparable[0].percent)} → ${formatPercent(percent)}. ${label}`;
      }
      const up = subjects.filter(item => item.change.previousDelta >= 2.5).sort((a, b) => b.change.previousDelta - a.change.previousDelta)[0];
      const down = subjects.filter(item => item.change.previousDelta <= -2.5).sort((a, b) => a.change.previousDelta - b.change.previousDelta)[0];
      const priorities = subjects.filter(item => item.reasons.length).sort((a, b) => b.reasons.length - a.reasons.length || a.percent - b.percent);
      const signals = [
        feedbackBenchmark(percent, classMean),
        isFiniteNumber(classMean) && isFiniteNumber(priorClassMean) && Math.abs((percent - classMean) - (prior.percent - priorClassMean)) >= 2.5
          ? `Bir önceki karşılaştırmada sınıf ortalaması ${formatPercent(priorClassMean)} idi. Sınıfa göre sonuç farkı ${feedbackPoints((percent - classMean) - (prior.percent - priorClassMean))} ${(percent - classMean) > (prior.percent - priorClassMean) ? 'iyileşti' : 'geriledi'}.` : '',
        up ? `${up.subject} sonucunda ${feedbackPoints(up.change.previousDelta)} artış${down ? `; ${down.subject} sonucunda ise ${feedbackPoints(down.change.previousDelta)} gerileme var.` : ' var.'}` :
          down ? `En belirgin gerileme ${down.subject} sonucunda: ${feedbackPoints(down.change.previousDelta)}.` : '',
        priorities.length ? `Bu hafta ilk çalışma için ${priorities[0].subject} sonuçlarından başlayabilirsiniz.` : ''
      ].filter(Boolean).join(' ');
      const needsSupport = percent < 70 || (isFiniteNumber(classMean) && percent < classMean - .5) || trajectory.previousDelta <= -2.5;
      const count = feedbackQuestionCount(result.total);
      const overallAction = needsSupport && !priorities.length ? {
        action: feedbackPractice('', [], count ? result.total : null),
        target: count ? subjectFeedbackTarget(result.total, count, []) : 'Bir sonraki hazırlıkta birlikte seçilen 5 benzer sorudan en az 3’ünü yardımsız çözmek.'
      } : null;
      return { subjects, priorities, lead, trendNote, signals, overallAction };
    }

    function feedbackReportHtml(student, exam, history, selected, detailed) {
      const feedback = buildStudentFeedback(student, exam, history, selected, detailed);
      if (!feedback) return '';
      const { subjects, priorities, lead, trendNote, signals, overallAction } = feedback;
      const section = (title, content, extra = '') => `<section class="learning-feedback ${extra}" data-feedback-section>
        <h3 class="report-section-title">${title}</h3>${content}</section>`;
      const paragraph = value => value ? `<p>${escapeHtml(value)}</p>` : '';
      return [
        subjects.length ? section('Ders Bazında Dönüt', subjects.map(item => `<article class="learning-feedback-item" data-feedback-item>
          <h4>${escapeHtml(item.subject)}</h4>${paragraph(item.narrative)}${paragraph(item.context)}${paragraph(item.topics)}</article>`).join('')) : '',
        section('Veliye Akademik Özet', paragraph(lead) + paragraph(trendNote) + paragraph(signals), 'learning-summary'),
        priorities.length ? section('Çalışma Planı ve Sonraki Hedefler', priorities.map(item => `<article class="learning-feedback-item" data-feedback-item>
          <h4>${escapeHtml(item.subject)}</h4><p class="learning-trigger">${escapeHtml(item.reasons.join(' · '))}</p>${paragraph(item.action)}
          <p class="learning-target"><strong>Önerilen hedef:</strong> ${escapeHtml(item.target)}</p></article>`).join(''), 'learning-goals')
          : overallAction ? section('Çalışma Planı ve Sonraki Hedef', paragraph(overallAction.action) +
            `<p class="learning-target"><strong>Önerilen hedef:</strong> ${escapeHtml(overallAction.target)}</p>`, 'learning-goals') : ''
      ].join('');
    }

    function buildSubjectComparisonBars(subjects, averageLabel) {
      const series = [
        ["student", "Öğrenci", "percent"],
        ["class", "Sınıf ort.", "classAverage"],
        ["general", averageLabel, "generalAverage"]
      ];
      return `
        <div class="analysis-subject-chart">
          ${subjects.map(item => `
            <section class="analysis-subject-group">
              <h4>${escapeHtml(item.name)}</h4>
              ${series.map(([token, label, key]) => `
                <div class="analysis-series-row series-${token}">
                  <span>${escapeHtml(label)}</span>
                  <div class="analysis-bar" aria-hidden="true">${isFiniteNumber(item[key]) ? `<i style="width:${clampPercent(item[key])}%"></i>` : ""}</div>
                  <strong>${formatPercent(item[key])}</strong>
                </div>`).join("")}
            </section>`).join("")}
        </div>`;
    }

    function compareStatus(value, averageValue) {
      if (!isFiniteNumber(value) || !isFiniteNumber(averageValue)) return { className: "status-mid", label: "Veri yok" };
      if (value < averageValue - 0.5) return { className: "status-low", label: "Ortalamanın altında" };
      if (value > averageValue + 0.5) return { className: "status-high", label: "Ortalamanın üstünde" };
      return { className: "status-mid", label: "Ortalama" };
    }

    function clampPercent(value) {
      if (!isFiniteNumber(value)) return 0;
      return Math.max(0, Math.min(100, value));
    }

    async function renderReportCanvas(source = els.reportCard) {
      const clone = source.cloneNode(true);
      if (source !== els.reportCard) {
        clone.id = 'reportCard';
        if (!source.classList.contains('report-card')) clone.className = 'report-card';
      }
      const width = 1000;
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.left = "-10000px";
      iframe.style.top = "0";
      iframe.style.width = `${width}px`;
      iframe.style.height = `${Math.max(source.scrollHeight + 80, 1000)}px`;
      iframe.style.border = "0";
      iframe.style.pointerEvents = "none";
      clone.style.width = `${width}px`;
      clone.style.maxWidth = "none";
      clone.style.margin = "0";
      prepareImagesForExport(clone);
      document.body.appendChild(iframe);
      try {
        const doc = iframe.contentDocument;
        const styles = Array.from(document.styleSheets).map(sheet => {
          try {return Array.from(sheet.cssRules).map(rule=>rule.cssText).join('\n');} catch {return '';}
        }).join('\n');
        doc.open();
        doc.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${styles}\n.analysis-chart-scroll{overflow:visible}.analysis-chart-scroll svg{min-width:0}#reportCard{padding:24px;box-sizing:border-box}</style></head><body style="margin:0;background:#fff">${clone.outerHTML}</body></html>`);
        doc.close();
        await waitForNextFrame();
        const target = doc.querySelector("#reportCard");
        const contentHeight = Math.ceil(Math.max(
          target.scrollHeight,
          target.getBoundingClientRect().height
        ));
        iframe.style.height = `${Math.max(contentHeight + 80, 1000)}px`;
        await waitForNextFrame();
        await waitForExportImages(doc.body);
        return await html2canvas(target, {
          scale: Math.min(2, window.devicePixelRatio || 2),
          height: contentHeight,
          windowHeight: Math.max(contentHeight + 80, 1000),
          scrollY: 0,
          backgroundColor: "#fffdfa",
          allowTaint: false,
          useCORS: false,
          imageTimeout: 0,
          logging: false
        });
      } finally {
        iframe.remove();
      }
    }

    function waitForNextFrame() {
      return new Promise((resolve) => requestAnimationFrame(() => resolve()));
    }

    function prepareImagesForExport(root) {
      root.querySelectorAll("img").forEach((img) => {
        const source = img.getAttribute("src") || "";
        img.removeAttribute("srcset");
        img.removeAttribute("crossorigin");
        if (source.startsWith("data:") || img.hasAttribute("data-agenda-brand-logo")) return;
        const holder = img.parentElement;
        if (holder) {
          holder.textContent = holder.classList.contains("report-photo") ? "Foto" : "";
        } else {
          img.remove();
        }
      });
    }

    function waitForExportImages(root) {
      const images = Array.from(root.querySelectorAll("img"));
      return Promise.all(images.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });
      }));
    }

    async function downloadImage(type) {
      if (!window.html2canvas) {
        toast("Görsel dışa aktarma kütüphanesi yüklenemedi.");
        return;
      }
      if (!beginReportExport()) return;
      try {
        const mime = type === "jpeg" ? "image/jpeg" : "image/png";
        const targets = reportExportTargets();
        for (const [index, target] of targets.entries()) {
          const canvas = await renderReportCanvas(target);
          const student = state.students.find(item => item.id === target.dataset.reportStudent);
          const link = document.createElement('a');
          link.href = canvas.toDataURL(mime, .94);
          link.download = `karne-${safeFileName(student ? `${fullName(student)}-${selectedReportName()}` : selectedReportName())}${targets.length > 1 ? `-${index + 1}` : ''}.${type === 'jpeg' ? 'jpg' : 'png'}`;
          link.click();
        }
      } catch (error) {
        console.error(error);
        toast("Karne görseli kaydedilemedi. Sayfayı yenileyip tekrar deneyin.");
      } finally {
        endReportExport();
      }
    }

    async function shareReportWhatsapp() {
      if (['classAnalysis', 'rankingList'].includes(els.reportType.value)) {toast('Veliyle paylaşmak için tek öğrenci karnesi seçin.');return;}
      if (els.reportStudent.value === '__all__' && ['academic', 'comparison'].includes(els.reportType.value)) {
        toast('Veliye göndermek için tek bir öğrenci seçin.');
        return;
      }
      if (!window.html2canvas || !window.jspdf) {
        toast("Çok sayfalı WhatsApp paylaşımı için PDF aracı yüklenemedi.");
        return;
      }
      if (!beginReportExport()) return;
      try {
        buildReport();
        const pdf = await createReportPdf(reportExportTargets());
        const blob = pdf.output("blob");
        const fileName = `karne-${safeFileName(selectedReportName())}.pdf`;
        const student = selectedReportStudentForShare();
        const phone = preferredParentPhone(student);
        const text = whatsappShareText(student);
        const file = new File([blob], fileName, { type: "application/pdf" });

        if (navigator.canShare?.({ files: [file] }) && navigator.share) {
          await navigator.share({ title: selectedReportName(), text, files: [file] });
          toast("Çok sayfalı karne PDF olarak paylaşım menüsüne hazırlandı.");
          return;
        }

        downloadBlob(blob, fileName);
        openWhatsapp(phone, `${text}\n\nKarne, okunaklı çok sayfalı PDF olarak indirildi. WhatsApp görüşmesine belge olarak ekleyebilirsiniz.`);
        toast("Karne çok sayfalı PDF olarak indirildi; WhatsApp açıldı.");
      } catch (error) {
        console.error(error);
        toast("WhatsApp paylaşımı hazırlanamadı. Karnenizi PDF veya JPEG olarak kaydedip elle gönderebilirsiniz.");
      } finally {
        endReportExport();
      }
    }

    function canvasToBlob(canvas, mime, quality) {
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Görsel dosyası oluşturulamadı."));
        }, mime, quality);
      });
    }

    async function copyImageToClipboard(blob) {
      if (!navigator.clipboard || typeof ClipboardItem === "undefined") return false;
      try {
        await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
        return true;
      } catch (error) {
        console.warn(error);
        return false;
      }
    }

    function downloadBlob(blob, fileName) {
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function beginReportExport() {
      if (reportExportInProgress) {
        toast("Karne aktarımı sürüyor.");
        return false;
      }
      reportExportInProgress = true;
      [els.downloadPdfBtn, els.downloadPngBtn, els.downloadJpegBtn, els.shareWhatsappBtn].forEach(button => {
        button.disabled = true;
        button.setAttribute("aria-busy", "true");
      });
      return true;
    }

    function endReportExport() {
      reportExportInProgress = false;
      [els.downloadPdfBtn, els.downloadPngBtn, els.downloadJpegBtn, els.shareWhatsappBtn].forEach(button => {
        button.disabled = false;
        button.removeAttribute("aria-busy");
      });
    }

    function analysisWorkbookRows() {
      const data = classAnalysis();
      const sheets = {
        'Sınavlar': [['Sınav','Tarih','Sınıf ortalaması (%)','Katılan','Sınıf mevcudu','Sonuç yok','Doğru','Yanlış','Boş','Net'],
          ...data.snapshots.map(item=>[item.exam.name,item.exam.date,item.percent,item.rows.length,data.students.length,data.students.length-item.rows.length,item.d,item.y,item.b,item.net])],
        'Dersler': [['Ders','Sınıf ortalaması (%)','Geçerli ders sonucu','Doğru','Yanlış','Boş'],...data.subjects.map(item=>[item.name,item.percent,item.count,item.d,item.y,item.b])],
        'Özet': [['Sınıf',classLabel(activeClass())],['Genel başarı (%)',data.percent],['Sınav sayısı',data.snapshots.length],['Geçerli sonuç',data.resultCount],['Hesap','Seçili sınavların sınıf ortalamalarının aritmetik ortalaması. Eksik sonuçlar sıfır sayılmaz. Başarı yüzdesidir; ulusal yüzdelik sıralama değildir.']]
      };
      if (els.analysisStudentNames?.checked) sheets['Öğrenciler'] = [['Okul no','Öğrenci','Sonuç sayısı','Seçili sınav','Başarı (%)','Sınıf farkı (puan)'],...data.students.map(item=>[item.student.schoolNo || '',fullName(item.student),item.entries.length,data.snapshots.length,item.percent,valueDelta(item.percent,data.percent)])];
      return sheets;
    }

    function downloadAnalysisExcel() {
      if (!window.XLSX) {toast('Excel aracı yüklenemedi.');return;}
      if (!classAnalysis().resultCount) {toast('Dışa aktarılacak geçerli sonuç yok.');return;}
      const workbook=XLSX.utils.book_new();
      for(const [name,rows] of Object.entries(analysisWorkbookRows())) {
        const sheet=XLSX.utils.aoa_to_sheet(rows);
        sheet['!cols']=rows[0].map((_,index)=>({wch:index===0?32:24}));
        XLSX.utils.book_append_sheet(workbook,sheet,name);
      }
      downloadBlob(new Blob([XLSX.write(workbook,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`${safeFileName(activeClass()?.name || 'sinif')}-sinif-analizi.xlsx`);
    }

    function selectedReportStudentForShare() {
      const type = els.reportType?.value || "academic";
      if (type === "rankingList" || type === "classList") return null;
      const id = type === "studentSummary"
        ? els.summaryStudent.value
        : type === "meetings" && els.meetingReportStudent.value !== "__all__"
          ? els.meetingReportStudent.value
          : els.reportStudent.value;
      return activeStudents().find((item) => item.id === id) || null;
    }

    function preferredParentPhone(student) {
      if (!student) return "";
      const family = student.family || {};
      return normalizeWhatsappPhone(family.motherPhone || family.fatherPhone || family.backupContactPhone || "");
    }

    function normalizeWhatsappPhone(value) {
      let digits = String(value || "").replace(/\D/g, "");
      if (!digits) return "";
      if (digits.startsWith("00")) digits = digits.slice(2);
      if (digits.startsWith("0") && digits.length === 11) digits = `90${digits.slice(1)}`;
      if (digits.length === 10 && digits.startsWith("5")) digits = `90${digits}`;
      return digits;
    }

    function whatsappShareText(student) {
      const reportType = els.reportType?.selectedOptions?.[0]?.textContent || "Karne";
      const name = student ? fullName(student) : activeClass()?.name || "Sınıf";
      return `${name} için ${reportType} hazırlandı.\nBy Kemal Öğretmen · kemalogretmenim.com.tr`;
    }

    function openWhatsapp(phone, text) {
      const encodedText = encodeURIComponent(text);
      const url = phone ? `https://wa.me/${phone}?text=${encodedText}` : `https://wa.me/?text=${encodedText}`;
      window.open(url, "_blank", "noopener");
    }

    async function downloadPdf() {
      if (!window.html2canvas || !window.jspdf) {
        toast("PDF dışa aktarma kütüphanesi yüklenemedi.");
        return;
      }
      if (!beginReportExport()) return;
      try {
        const pdf = await createReportPdf(reportExportTargets());
        pdf.save(`karne-${safeFileName(selectedReportName())}.pdf`);
      } catch (error) {
        console.error(error);
        toast("PDF kaydedilemedi. Sayfayı yenileyip tekrar deneyin.");
      } finally {
        endReportExport();
      }
    }

    async function createReportPdf(targets) {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({orientation: 'p', unit: 'mm', format: 'a4', compress: true});
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 8;
      for (const [index, target] of targets.entries()) {
        const canvas = await renderReportCanvas(target);
        const scale = Math.min((pageWidth - margin * 2) / canvas.width, (pageHeight - margin * 2) / canvas.height);
        const width = canvas.width * scale;
        const height = canvas.height * scale;
        if (index) pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg', .96), 'JPEG', (pageWidth - width) / 2, (pageHeight - height) / 2, width, height);
      }
      return pdf;
    }

    function reportExportTargets() {
      const ranking = els.reportCard.querySelector('.trial-ranking-report');
      if (ranking) {
        const length = ranking.querySelector('tbody').children.length;
        return Array.from({ length: Math.ceil(length / 18) }, (_, index) => {
          const page = els.reportCard.cloneNode(true);
          Array.from(page.querySelector('tbody').children).forEach((row, i) => {
            if (i < index * 18 || i >= (index + 1) * 18) row.remove();
          });
          page.querySelector('.trial-ranking-report').insertAdjacentHTML('beforeend', `<p class="analysis-caption">Sayfa ${index + 1} / ${Math.ceil(length / 18)}</p>`);
          return page;
        });
      }
      const classReport = els.reportCard.querySelector('[data-class-analysis]');
      if (classReport) {
        const sections = [];
        classReport.querySelectorAll('.analysis-section').forEach(section => {
          const body = section.querySelector('tbody');
          const charts = section.querySelectorAll('.analysis-chart-scroll');
          const rows = body ? Array.from(body.children) : [];
          const count = Math.max(1, charts.length, Math.ceil(rows.length / 20));
          for (let page = 0; page < count; page++) {
            const copy = section.cloneNode(true);
            if (body) Array.from(copy.querySelector('tbody').children).forEach((row,index)=>{if(index < page*20 || index >= (page+1)*20)row.remove();});
            if (charts.length) copy.querySelectorAll('.analysis-chart-scroll').forEach((chart,index)=>{if(index !== page)chart.remove();});
            sections.push(copy);
          }
        });
        return sections.map((section,index)=>{
          const page=document.createElement('article');
          page.className='report-card class-analysis-report';
          page.innerHTML=classReport.querySelector('.report-header').outerHTML + classReport.querySelector('.analysis-summary-line').outerHTML;
          page.appendChild(section);
          page.insertAdjacentHTML('beforeend',`<p class="analysis-caption">${index+1} / ${sections.length}</p>${reportFooterHtml()}`);
          return page;
        });
      }
      const pages = Array.from(els.reportCard.querySelectorAll('.student-report-page'));
      return pages.length ? pages.flatMap(studentReportExportPages) : [els.reportCard];
    }

    function studentReportExportPages(report) {
      const sections = report.querySelectorAll('[data-comparison-section], [data-feedback-section], [data-book-section]');
      if (!sections.length) return [report];
      const hasComparison = Boolean(report.querySelector('[data-comparison-section]'));
      const content = [];
      sections.forEach(section => {
        const charts = section.querySelectorAll('.analysis-chart-scroll');
        const isFeedback = section.hasAttribute('data-feedback-section');
        const rowSelector = isFeedback ? '[data-feedback-item]' : section.querySelector('tbody') ? 'tbody tr' : '.stacked-row';
        const rowCount = section.querySelectorAll(rowSelector).length;
        const pageSize = isFeedback ? 3 : 16;
        const count = Math.max(1, charts.length, Math.ceil(rowCount / pageSize));
        for (let page = 0; page < count; page++) {
          const copy = section.cloneNode(true);
          copy.querySelectorAll(rowSelector).forEach((row, index) => {
            if (index < page * pageSize || index >= (page + 1) * pageSize) row.remove();
          });
          copy.querySelectorAll('.analysis-chart-scroll').forEach((chart, index) => {
            if (index !== page) chart.remove();
          });
          content.push(copy);
        }
      });
      const pages = [];
      if (!hasComparison && report.querySelector('.report-kpis')) {
        const overview = report.cloneNode(true);
        overview.querySelectorAll('[data-feedback-section], [data-book-section], .report-footer').forEach(node => node.remove());
        pages.push(overview);
      }
      content.forEach((section, index) => {
        const page = report.cloneNode(false);
        page.appendChild(report.querySelector('.report-header').cloneNode(true));
        if (hasComparison && !index) page.appendChild(report.querySelector('.report-kpis').cloneNode(true));
        page.appendChild(section);
        pages.push(page);
      });
      return pages.map((page, index) => {
        page.insertAdjacentHTML('beforeend', `<p class="analysis-caption">Sayfa ${index + 1} / ${pages.length}</p>${reportFooterHtml()}`);
        return page;
      });
    }

    function selectedReportName() {
      const type = els.reportType?.value || "academic";
      if (type === "classAnalysis") return `${activeClass()?.name || 'sinif'}-sinif-analizi`;
      if (type === "classList") return `${activeClass()?.name || "sinif"}-resimli-sinif-listesi`;
      if (type === "rankingList") return isTrialAverageRanking() ? `${activeClass()?.name || 'sinif'}-deneme-ortalamasi` : `${selectedRankingExam()?.name || "sinav"}-siralamasi`;
      if (type === "meetings") return `${activeClass()?.name || "sinif"}-veli-gorusme-raporu`;
      if (type === "studentSummary") {
        const selected = state.students.find((item) => item.id === els.summaryStudent.value) || activeStudents()[0];
        return `${fullName(selected || {})}-ogrenci-bilgi-ozeti`;
      }
      const student = activeStudents().find((item) => item.id === els.reportStudent.value);
      const reportOwner = els.reportStudent.value === '__all__' ? activeClass()?.name || 'sinif' : fullName(student || {});
      if (type === "comparison") return `${reportOwner}-karsilastirmali-karne`;
      if (type === 'academic' && reportBookMode() === 'books') return `${reportOwner}-kitap-gelisim-karnesi`;
      const exam = state.exams.find((item) => item.id === els.reportExam.value);
      const filter = { __selected__: 'secili-sinavlar', __trials__: 'tum-denemeler' }[els.reportExam.value];
      return `${reportOwner}-${exam?.name || filter || 'tum-sinavlar'}`;
    }

    function exportBackup() {
      flushFormSaves();
      const snapshot = failedAgendaBackup || buildCloudSnapshot();
      downloadAgendaBackup({
        ...snapshot,
        lessonPlannerState: failedPlannerBackup || snapshot.lessonPlannerState
      }, "yedek");
    }

    async function exportCloudRecovery() {
      const userId = cloudSync.userId;
      const version = document.getElementById("cloudRecoveryVersion")?.value === "cloud" ? "cloud" : "local";
      try {
        if (!userId) { toast("Kurtarma yedekleri için ilgili öğretmen hesabıyla giriş yapın."); return; }
        const record = await accessCloudRecovery(userId);
        if (userId !== cloudSync.userId) return;
        const snapshot = record?.[version];
        if (!snapshot) { toast("Bu sürüm için bu cihazda kurtarma yedeği yok."); return; }
        downloadAgendaBackup(snapshot, version === "cloud" ? "kurtarma-bulut" : "kurtarma-cihaz");
      } catch (error) {
        console.warn(error);
        toast("Kurtarma yedeği açılamadı.");
      }
    }

    function downloadAgendaBackup(snapshot, name) {
      const backup = { ...snapshot.agendaState, lessonPlannerBackup: snapshot.lessonPlannerState };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `kemal-ogretmen-ajandasi-${name}-${today()}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
    }

    function readLessonPlannerBackup() {
      try {
        const raw = agendaStorage.getItem(LESSON_PLANNER_STORE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (error) {
        console.warn(error);
        return null;
      }
    }

    function restoreLessonPlannerBackup(data) {
      if (!agendaSessionCurrent()) return;
      if (!data) return;
      try {
        agendaStorage.setItem(LESSON_PLANNER_STORE_KEY, JSON.stringify(data));
        failedPlannerBackup = null;
        notifyPlannerRestored(data);
      } catch (error) {
        console.warn(error);
        failedPlannerBackup = data;
        renderCloudSyncStatus();
        toast("Ders planı kaydedilemedi. JSON yedeğini indirin.");
      }
    }

    function notifyPlannerRestored(data) {
      els.lessonPlannerFrame?.contentWindow?.postMessage({
        type: "kemal-ajanda-restore-planner",
        plannerState: data,
        date: isDateKey(state.lessonPlannerFocusDate) ? state.lessonPlannerFocusDate : today()
      }, window.location.origin === 'null' ? '*' : window.location.origin);
    }

    function importBackup() {
      const file = els.backupFile.files?.[0];
      if (!file) {
        toast("Önce yedek dosyasını seçin.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          if (!Array.isArray(imported.classes) || !Array.isArray(imported.students) || !Array.isArray(imported.exams)) {
            throw new Error("Yedek biçimi geçerli değil.");
          }
          const lessonPlannerBackup = imported.lessonPlannerBackup || null;
          delete imported.lessonPlannerBackup;
          const next = normalizeState(imported);
          ensureAgendaClass(next);
          next.updatedAt = new Date().toISOString();
          const entries = [[STORE_KEY, agendaStorage.getItem(STORE_KEY), JSON.stringify(next)]];
          if (lessonPlannerBackup) entries.push([LESSON_PLANNER_STORE_KEY, agendaStorage.getItem(LESSON_PLANNER_STORE_KEY), JSON.stringify(lessonPlannerBackup)]);
          persistCloudDownload(entries);
          state = next;
          if (lessonPlannerBackup) notifyPlannerRestored(lessonPlannerBackup);
          ensureInitialClass();
          queueCloudSave();
          renderAll();
          toast("Yedek yüklendi.");
        } catch (error) {
          toast(error?.name === "QuotaExceededError" ? "Yedek bu tarayıcıya sığmadı. Mevcut kayıt korundu." : error.message || "Yedek okunamadı.");
        }
      };
      reader.readAsText(file);
    }

    function clearAllData() {
      const answer = prompt("Bu tarayıcıdaki tüm ajanda verisi silinecek ve bu işlem geri alınamaz. Önce yedek aldığınızdan emin olun. Devam etmek için SİL yazın.");
      if (String(answer || "").trim().toLocaleUpperCase("tr") !== "SİL") { if (answer !== null) toast("Silme iptal edildi: SİL yazılmadı."); return; }
      agendaStorage.removeItem(STORE_KEY);
      state = loadState();
      ensureInitialClass();
      renderAll();
      toast("Yerel veri sıfırlandı.");
    }

    function showView(viewId) {
      if (!Object.hasOwn(pageMeta, viewId)) return;
      flushFormSaves();
      const changed = document.body.dataset.agendaView !== viewId;
      document.body.dataset.agendaView=viewId;
      agendaMenu?.afterNavigation();
      document.querySelectorAll(".content-view").forEach((view) => view.classList.toggle("active", view.id === viewId));
      document.querySelectorAll(".nav button").forEach((button) => {
        const active = button.dataset.view === viewId;
        button.classList.toggle("active", active);
        if (active) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
      });
      els.pageTitle.textContent = pageMeta[viewId]?.[0] || "";
      els.pageSubtitle.textContent = pageMeta[viewId]?.[1] || "";
      if (viewId === "trackingView") renderAgendaTracking();
      if (viewId === "reportsView") buildReport();
      if (viewId === "scheduleView") {
        renderLessonPlannerFocus();
        syncLessonPlannerFrame();
      }
      if (viewId === "weeklyPlanView") renderWeeklyPlan();
      if (viewId === "dashboardView") void refreshAgendaWeather();
      if (changed) window.scrollTo?.({ top: 0, behavior: "instant" });
    }

    function deleteNote(studentId, noteId) {
      const student = state.students.find((item) => item.id === studentId);
      if (!student) return;
      const previous = student.notes;
      student.notes = (student.notes || []).filter((item) => item.id !== noteId);
      if (!saveState()) { student.notes = previous; return; }
      if (studentEntryIds.notes === noteId) {
        studentEntryIds.notes = null; els.noteText.value = ""; clearFormSave("note");
      }
      renderStudentNotes(student);
      renderDashboard();
      renderReportSelectors();
    }

    function deleteMeeting(studentId, meetingId) {
      const student = state.students.find((item) => item.id === studentId);
      if (!student) return;
      const previous = student.meetings;
      student.meetings = (student.meetings || []).filter((item) => item.id !== meetingId);
      if (!saveState()) { student.meetings = previous; return; }
      if (studentEntryIds.meetings === meetingId) {
        studentEntryIds.meetings = null; els.meetingText.value = ""; clearFormSave("meeting");
      }
      renderStudentMeetings(student);
      renderDashboard();
      renderReportSelectors();
    }

    function fullName(student) {
      return `${student.firstName || ""} ${student.lastName || ""}`.replace(/\s+/g, " ").trim() || "İsimsiz Öğrenci";
    }

    function cleanName(value) {
      return cleanCell(value).replace(/\s+/g, " ").trim();
    }

    function cleanClassName(value) {
      return cleanName(value);
    }

    function cleanCell(value) {
      return value === null || value === undefined ? "" : String(value).trim();
    }

    function toNumberOrNull(value) {
      if (value === null || value === undefined || value === "") return null;
      if (typeof value === "number" && Number.isFinite(value)) return value;
      const number = Number(String(value).replace(",", "."));
      return Number.isFinite(number) ? number : null;
    }

    function isD(value) { return normalize(value) === "D" || normalize(value).includes("DOGRU"); }
    function isY(value) { return normalize(value) === "Y" || normalize(value).includes("YANLIS"); }
    function isB(value) { return normalize(value) === "B" || normalize(value).includes("BOS"); }
    function isPercent(value) {
      const label = normalize(value);
      return label === "%" || label.includes("YUZDE") || label.includes("BASARI");
    }
    function isTotalLabel(value) { return normalize(value).includes("TOPLAM"); }
    function isIdentityLabel(value) {
      const label = normalize(value);
      return label.includes("OKUL") || label.includes("NUMARA") || label.includes("AD") || label.includes("SOYAD") || label.includes("OGRENCI");
    }

    function normalize(value) {
      return cleanCell(value)
        .toLocaleUpperCase("tr-TR")
        .replaceAll("İ", "I")
        .replaceAll("İ", "I")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^A-Z0-9%]+/g, " ")
        .trim();
    }

    function formatDate(value) {
      if (!value) return "Tarih yok";
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return "Geçersiz tarih";
      return date.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
    }

    function formatPercent(value) {
      return isFiniteNumber(value) ? `%${value.toFixed(1).replace(".", ",")}` : "-";
    }

    function formatNumber(value) {
      if (!isFiniteNumber(value)) return "-";
      const rounded = Math.round(value * 10) / 10;
      const digits = Number.isInteger(rounded) ? 0 : 1;
      return rounded.toFixed(digits).replace(".", ",");
    }

    function formatNet(value) {
      return isFiniteNumber(value) ? value.toLocaleString('tr-TR', {maximumFractionDigits: 2}) : '-';
    }

    function formatPointInputNumber(value) {
      if (!isFiniteNumber(value)) return "";
      const rounded = Math.round(value * 10) / 10;
      const digits = Number.isInteger(rounded) ? 0 : 1;
      return rounded.toFixed(digits);
    }

    function formatScore(value, maxScore = 100) {
      if (!isFiniteNumber(value)) return "-";
      if (!isFiniteNumber(maxScore) || Math.abs(maxScore - 100) < 0.001) return formatPercent(value);
      return `${formatNumber(value)} / ${formatNumber(maxScore)}`;
    }

    function average(values) {
      const nums = values.filter(isFiniteNumber);
      return nums.length ? nums.reduce((sum, item) => sum + item, 0) / nums.length : null;
    }

    function isFiniteNumber(value) {
      return typeof value === "number" && Number.isFinite(value);
    }

    function safeFileName(value) {
      return normalize(value || "karne").toLocaleLowerCase("tr-TR").replace(/\s+/g, "-") || "karne";
    }

    function cssEscape(value) {
      if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(value);
      return String(value).replace(/["\\]/g, "\\$&");
    }

    function safeImageSource(value) {
      if (typeof value !== "string") return "";
      if (/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[a-zA-Z0-9+/=\s]+$/.test(value)) return value;
      try {
        const url = new URL(value);
        if (url.protocol === "https:" && !url.username && !url.password) return url.href;
      } catch { /* Untrusted imported image fields stay inert. */ }
      return "";
    }

    function escapeHtml(value) {
      return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
    }

    function toast(message) {
      const box = els.toast || document.getElementById("toast");
      box.textContent = message;
      box.classList.add("show");
      clearTimeout(box._timer);
      box._timer = setTimeout(() => box.classList.remove("show"), 2800);
    }
