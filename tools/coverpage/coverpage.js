(() => {
    'use strict';


    const DEPARTMENTS = [

        'Civil Engineering (CE)',
        'Mechanical Engineering (ME)',
        'Electrical and Electronic Engineering (EEE)',
        'Computer Science and Engineering (CSE)',
        'Chemical Engineering (ChE)',
        'Industrial and Production Engineering (IPE)',
        'Naval Architecture and Marine Engineering (NAME)',
        'Biomedical Engineering (BME)',
        'Materials and Metallurgical Engineering (MME)',
        'Architecture (Arch)',
        'Urban and Regional Planning (URP)',
        'Water Resources Engineering (WRE)',
        'Petroleum and Mineral Resources Engineering (PMRE)',
        'Nanomaterials and Ceramic Engineering (NCE)',
        'Mathematics (MATH)',
        'Physics (PHYS)',
        'Chemistry (CHEM)',
        'Humanities (HUM)',

    ];

    const LEVEL_TERMS = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2', '4-1', '4-2'];

    const TITLE_LABEL_MAP = {

        'Lab Report': 'Experiment',
        'Assignment': 'Title',
        'Project Report': 'Project Title',
        'Term Paper': 'Title',

    };

    const DEFAULT_LOGO_SRC = '../../asset/frontPage/buetLogo.jpg';
    const PROFILE_KEY = 'synapse-coverpage-profile';
    const GROUPS_KEY = 'synapse-coverpage-groups';

    let currentLogoSrc = DEFAULT_LOGO_SRC;
    let currentAccentColor = '#a11f24';
    let currentBgSrc = '';
    let currentBgOpacity = 0.15;
    let currentBgSizeMode = 'cover';
    let groupMembers = [
        { name: '', roll: '' },
        { name: '', roll: '' }
    ];
    let fileNameTouched = false;
    let renderTimer = null;

    const scheduleRender = (delay = 60) => {
        clearTimeout(renderTimer);
        renderTimer = setTimeout(render, delay);
    };


    const el = (id) => document.getElementById(id);

    const escapeHtml = (str) =>
        (str || '').toString()
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');

    const sanitizeForFile = (str) =>
        (str || '').toString().trim().replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '');

    const stripParenthetical = (str) => (str || '').replace(/\s*\([^)]*\)\s*$/, '').trim();

    const ORDINAL_SUFFIX = (n) => {
        const v = n % 100;
        if (v >= 11 && v <= 13) return 'th';
        switch (n % 10) {
            case 1: return 'st';
            case 2: return 'nd';
            case 3: return 'rd';
            default: return 'th';
        }
    };

    const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    const formatDate = (value) => {
        if (!value) return '__________';
        const [y, m, d] = value.split('-').map(Number);
        if (!y || !m || !d) return '__________';
        const date = new Date(y, m - 1, d);
        const day = date.getDate();
        return `${DAY_NAMES[date.getDay()]}, ${day}${ORDINAL_SUFFIX(day)} ${MONTH_NAMES[date.getMonth()]}, ${date.getFullYear()}`;
    };

    const chunkArray = (arr, size) => {
        const chunks = [];
        for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
        return chunks;
    };


    function populateSelects() {
        const deptSelect = el('department');
        DEPARTMENTS.forEach((d) => {
            const opt = document.createElement('option');
            opt.value = d;
            opt.textContent = d;
            deptSelect.appendChild(opt);
        });
        const customDeptOpt = document.createElement('option');
        customDeptOpt.value = 'Custom';
        customDeptOpt.textContent = 'Custom…';
        deptSelect.appendChild(customDeptOpt);
        deptSelect.value = 'Biomedical Engineering (BME)';

        const ltSelect = el('levelTerm');
        LEVEL_TERMS.forEach((lt) => {
            const [level, term] = lt.split('-');
            const opt = document.createElement('option');
            opt.value = lt;
            opt.textContent = `Level ${level} - Term ${term}`;
            ltSelect.appendChild(opt);
        });
        ltSelect.value = '2-1';
    }


    function syncConditionalFields() {
        el('customInstituteBlock').classList.toggle('hidden', el('instituteSelect').value !== 'custom');
        el('customDepartmentBlock').classList.toggle('hidden', el('department').value !== 'Custom');
        el('customFileTypeBlock').classList.toggle('hidden', el('fileType').value !== 'Custom');
        el('customTitleLabelBlock').classList.toggle('hidden', el('titleLabel').value !== 'Custom');
        const isGroup = el('isGroup').checked;
        const groupMode = el('groupMode').value;
        el('groupBlock').classList.toggle('hidden', !isGroup);
        el('groupRollsBlock').classList.toggle('hidden', groupMode !== 'rolls');
        el('groupMembersBlock').classList.toggle('hidden', groupMode !== 'members');
        el('bgControlsBlock').classList.toggle('hidden', !currentBgSrc);
    }

    function renderMemberEditor() {
        const list = el('memberList');
        if (!list) return;
        list.innerHTML = groupMembers.map((m, idx) => `
            <div class="member-row" data-idx="${idx}">
                <input type="text" class="member-name" placeholder="Lab mate name" value="${escapeHtml(m.name)}">
                <input type="text" class="member-roll" placeholder="Roll / ID" value="${escapeHtml(m.roll)}">
                <button type="button" class="member-del" data-del="${idx}" title="Remove">&times;</button>
            </div>
        `).join('');
    }


    function collectFormData() {
        const instituteMode = el('instituteSelect').value;
        const instituteName = instituteMode === 'custom'
            ? (el('customInstituteName').value.trim() || 'Your Institution Name')
            : 'Bangladesh University of Engineering and Technology';

        const deptRaw = el('department').value;
        const department = deptRaw === 'Custom'
            ? (el('customDepartment').value.trim() || '__________')
            : stripParenthetical(deptRaw);

        const [level, term] = el('levelTerm').value.split('-');

        const fileTypeRaw = el('fileType').value;
        const fileType = fileTypeRaw === 'Custom'
            ? (el('customFileType').value.trim() || 'Document')
            : fileTypeRaw;

        const titleLabelRaw = el('titleLabel').value;
        const titleLabel = titleLabelRaw === 'Custom'
            ? (el('customTitleLabel').value.trim() || 'Title')
            : titleLabelRaw;

        const isGroup = el('isGroup').checked;
        const groupMode = el('groupMode').value;
        const rolls = isGroup && groupMode === 'rolls'
            ? el('groupRolls').value.split(',').map((s) => s.trim()).filter(Boolean)
            : [];
        const members = isGroup && groupMode === 'members'
            ? groupMembers.filter((m) => (m.name && m.name.trim()) || (m.roll && m.roll.trim()))
            : [];
        const rollsPerRow = Math.max(1, Math.min(8, parseInt(el('rollsPerRow').value, 10) || 5));

        return {
            instituteName,
            logoSrc: currentLogoSrc,
            department,
            level: level || '',
            term: term || '',
            courseCode: el('courseCode').value.trim(),
            courseName: el('courseName').value.trim(),
            fileType,
            docNumber: el('docNumber').value.trim(),
            titleLabel,
            titleText: el('titleText').value.trim(),
            name: el('studentName').value.trim(),
            studentId: el('studentId').value.trim(),
            section: el('section').value.trim(),
            isGroup,
            groupMode,
            rolls,
            members,
            rollsPerRow,
            datePerformance: el('datePerformance').value,
            dateSubmission: el('dateSubmission').value,
            includeCredit: el('includeCredit').checked,
            accentColor: currentAccentColor,
            bgSrc: currentBgSrc,
            bgOpacity: currentBgOpacity,
            bgSizeMode: currentBgSizeMode,
        };
    }


    function renderRollTable(rolls, perRow) {
        if (!rolls.length) return '';
        const chunks = chunkArray(rolls, perRow);
        const rows = chunks.map((row) => {
            const cells = [...row];
            while (cells.length < perRow) cells.push('');
            return `<tr>${cells.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`;
        }).join('');
        return `<table class="pf-roll-table">${rows}</table>`;
    }

    function renderMemberTable(members) {
        if (!members.length) return '';
        const rows = members.map((m) => `<tr><td>${escapeHtml(m.name || '—')}</td><td>${escapeHtml(m.roll || '—')}</td></tr>`).join('');
        return `<table class="pf-member-table"><thead><tr><th>Name</th><th>Student ID</th></tr></thead><tbody>${rows}</tbody></table>`;
    }

    function buildPreviewHtml(data) {
        const bgLayer = data.bgSrc
            ? (() => {
                const bgSize = data.bgSizeMode === 'tile' ? '180px auto' : data.bgSizeMode;
                const bgRepeat = data.bgSizeMode === 'tile' ? 'repeat' : 'no-repeat';
                return `<div class="pf-bg" style="background-image:url('${data.bgSrc}');background-size:${bgSize};background-repeat:${bgRepeat};opacity:${data.bgOpacity};"></div>`;
            })()
            : '';

        const accentBar = data.accentColor && data.accentColor !== 'none'
            ? `<div class="pf-accent" style="background:${data.accentColor}"></div>`
            : '';

        const logo = data.logoSrc
            ? `<img src="${data.logoSrc}" class="pf-logo" alt="Institution logo" onerror="this.parentElement.style.display='none'; window.__synapseLogoMissing && window.__synapseLogoMissing();">`
            : '';

        const courseLine = [data.courseCode, data.courseName].filter(Boolean).join(': ');

        const docTypeLine = data.docNumber
            ? `${escapeHtml(data.fileType)} - ${escapeHtml(data.docNumber)}`
            : escapeHtml(data.fileType);

        const groupBlock = data.isGroup
            ? (data.groupMode === 'members' ? renderMemberTable(data.members) : renderRollTable(data.rolls, data.rollsPerRow))
            : '';

        const credit = data.includeCredit
            ? '<div class="pf-credit">Generated with Synapse</div>'
            : '';

        return `
            ${bgLayer}
            ${accentBar}
            <div class="pf-content">
                <div class="pf-logo-wrap">${logo}</div>
                <div class="pf-uni">${escapeHtml(data.instituteName)}</div>
                ${data.department ? `<div class="pf-dept">Department of ${escapeHtml(data.department)}</div>` : ''}
                ${(data.level || data.term) ? `<div class="pf-level">Level - ${escapeHtml(data.level)}&nbsp;&nbsp;&nbsp;Term - ${escapeHtml(data.term)}</div>` : ''}
                ${courseLine ? `<div class="pf-course">${escapeHtml(courseLine)}</div>` : ''}
                <hr class="pf-rule">
                <div class="pf-doctype">${docTypeLine}</div>
                <hr class="pf-rule pf-rule-thick">
                <div class="pf-title"><span class="pf-title-label">${escapeHtml(data.titleLabel)}:</span> ${escapeHtml(data.titleText).toUpperCase() || '__________'}</div>
                <hr class="pf-rule">
                <div class="pf-submitted">
                    <div class="pf-submitted-label">Submitted by:</div>
                    <div class="pf-submitted-grid">
                        <div class="pf-row"><span>Name</span><span>:</span><span>${escapeHtml(data.name) || '__________'}</span></div>
                        <div class="pf-row"><span>Student ID</span><span>:</span><span>${escapeHtml(data.studentId) || '__________'}</span></div>
                        <div class="pf-row"><span>Section</span><span>:</span><span>${escapeHtml(data.section) || '__________'}</span></div>
                    </div>
                    ${groupBlock}
                </div>
                <div class="pf-dates">
                    <div>Date of Performance: <strong>${formatDate(data.datePerformance)}</strong></div>
                    <div>Date of Submission: <strong>${formatDate(data.dateSubmission)}</strong></div>
                </div>
                ${credit}
            </div>
        `;
    }

    function fitToOnePage(frame) {
        frame.classList.remove('pf-compact', 'pf-ultra-compact');
        let overflowing = frame.scrollHeight > frame.clientHeight;
        if (overflowing) {
            frame.classList.add('pf-compact');
        }
        overflowing = frame.scrollHeight > frame.clientHeight;
        if (overflowing) {
            frame.classList.add('pf-ultra-compact');
        }
        overflowing = frame.scrollHeight > frame.clientHeight;
        el('overflowWarning').classList.toggle('hidden', !overflowing && !frame.classList.contains('pf-compact'));
        return overflowing;
    }

    function updateFileNameField(data) {
        if (fileNameTouched) return;
        const parts = [
            sanitizeForFile(data.courseCode) || 'CoverPage',
            sanitizeForFile(data.fileType),
            data.docNumber ? `No${sanitizeForFile(data.docNumber)}` : '',
            sanitizeForFile(data.studentId),
        ].filter(Boolean);
        el('fileName').value = parts.join('_') || 'CoverPage';
    }

    function render() {
        syncConditionalFields();
        const data = collectFormData();
        const frame = el('pageFrame');
        frame.innerHTML = buildPreviewHtml(data);
        fitToOnePage(frame);
        updateFileNameField(data);
        updateScale();
    }

    function updateScale() {
        const viewport = el('pageViewport');
        const scaler = el('pageScaler');
        const frame = el('pageFrame');
        const available = viewport.clientWidth - 24;
        const scale = Math.min(available / 794, 1);
        frame.style.transform = `scale(${scale})`;
        scaler.style.width = `${794 * scale}px`;
        scaler.style.height = `${1123 * scale}px`;
    }

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(updateScale, 80);
    });


    window.__synapseLogoMissing = () => {
        if (el('instituteSelect').value !== 'custom') {
            el('logoWarning').classList.remove('hidden');
        }
    };

    el('instituteSelect').addEventListener('change', () => {
        if (el('instituteSelect').value === 'custom') {
            const uploaded = el('customLogoUpload').dataset.src;
            currentLogoSrc = uploaded || '';
            el('logoWarning').classList.add('hidden');
        } else {
            currentLogoSrc = DEFAULT_LOGO_SRC;
        }
        render();
    });

    el('customLogoUpload').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            e.target.dataset.src = reader.result;
            if (el('instituteSelect').value === 'custom') {
                currentLogoSrc = reader.result;
                render();
            }
        };
        reader.readAsDataURL(file);
    });


    el('colorSwatches').addEventListener('click', (e) => {
        const btn = e.target.closest('.swatch');
        if (!btn) return;
        document.querySelectorAll('#colorSwatches .swatch').forEach((s) => s.classList.remove('active'));
        btn.classList.add('active');
        currentAccentColor = btn.dataset.color;
        render();
    });


    // Map file type to sensible title label BEFORE form change listener renders
    el('fileType').addEventListener('change', () => {
        const mapped = TITLE_LABEL_MAP[el('fileType').value];
        if (mapped) el('titleLabel').value = mapped;
    });

    // Background image upload, opacity, fit mode & remove
    el('bgImageUpload').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            currentBgSrc = reader.result;
            render();
        };
        reader.readAsDataURL(file);
    });

    el('bgOpacity').addEventListener('input', (e) => {
        currentBgOpacity = Math.max(0.05, Math.min(1, Number(e.target.value) / 100));
        el('bgOpacityVal').textContent = e.target.value;
        scheduleRender(25);
    });

    el('bgSizeMode').addEventListener('change', (e) => {
        currentBgSizeMode = e.target.value;
        render();
    });

    el('removeBgBtn').addEventListener('click', () => {
        currentBgSrc = '';
        el('bgImageUpload').value = '';
        render();
    });

    // Group lab mate rows (Name + Roll)
    el('addMemberBtn').addEventListener('click', () => {
        groupMembers.push({ name: '', roll: '' });
        renderMemberEditor();
    });

    el('memberList').addEventListener('input', (e) => {
        const row = e.target.closest('.member-row');
        if (!row) return;
        const idx = Number(row.dataset.idx);
        if (e.target.classList.contains('member-name')) groupMembers[idx].name = e.target.value;
        if (e.target.classList.contains('member-roll')) groupMembers[idx].roll = e.target.value;
        scheduleRender(60);
    });

    el('memberList').addEventListener('click', (e) => {
        const btn = e.target.closest('.member-del');
        if (!btn) return;
        groupMembers.splice(Number(btn.dataset.del), 1);
        renderMemberEditor();
        render();
    });

    const form = el('coverForm');
    form.addEventListener('input', (e) => {
        if (e.target.closest('#memberList') || e.target.id === 'bgOpacity') return;
        scheduleRender(60);
    });
    form.addEventListener('change', (e) => {
        if (e.target.id === 'bgImageUpload') return;
        render();
    });

    el('fileName').addEventListener('input', () => { fileNameTouched = true; });


    el('resetBtn').addEventListener('click', () => {
        if (!confirm('Reset all fields to their defaults?')) return;
        form.reset();
        el('instituteSelect').value = 'buet';
        el('department').value = 'Biomedical Engineering (BME)';
        el('levelTerm').value = '2-1';
        el('fileType').value = 'Lab Report';
        el('docNumber').value = '1';
        el('titleLabel').value = 'Experiment';
        el('rollsPerRow').value = 5;
        currentLogoSrc = DEFAULT_LOGO_SRC;
        currentAccentColor = '#a11f24';
        currentBgSrc = '';
        currentBgOpacity = 0.15;
        currentBgSizeMode = 'cover';
        el('bgOpacity').value = 15;
        el('bgOpacityVal').textContent = '15';
        el('bgSizeMode').value = 'cover';
        el('bgImageUpload').value = '';
        groupMembers = [{ name: '', roll: '' }, { name: '', roll: '' }];
        renderMemberEditor();
        document.querySelectorAll('#colorSwatches .swatch').forEach((s) => s.classList.remove('active'));
        document.querySelector('#colorSwatches .swatch[data-color="#a11f24"]').classList.add('active');
        fileNameTouched = false;
        el('fileName').value = '';
        el('logoWarning').classList.add('hidden');
        render();
    });


    function showLoading(text) {
        el('loadingText').textContent = text;
        el('loadingOverlay').classList.add('active');
    }

    function hideLoading() {
        el('loadingOverlay').classList.remove('active');
    }

    async function withFullSizeFrame(fn) {
        const scaler = el('pageScaler');
        const frame = el('pageFrame');
        const prev = {
            transform: frame.style.transform,
            width: scaler.style.width,
            height: scaler.style.height,
            overflow: scaler.style.overflow,
        };
        frame.style.transform = 'none';
        scaler.style.width = '794px';
        scaler.style.height = '1123px';
        scaler.style.overflow = 'visible';
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        try {
            await fn();
        } finally {
            frame.style.transform = prev.transform;
            scaler.style.width = prev.width;
            scaler.style.height = prev.height;
            scaler.style.overflow = prev.overflow;
        }
    }

    async function compileCoverPdf() {
        const canvas = await html2canvas(el('pageFrame'), {
            scale: 3,
            useCORS: true,
            backgroundColor: '#ffffff',
        });
        const imgData = canvas.toDataURL('image/jpeg', 0.97);
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
        const name = (el('fileName').value.trim() || 'CoverPage').replace(/\.pdf$/i, '') + '.pdf';
        return { pdf, name };
    }

    el('generateBtn').addEventListener('click', async () => {
        if (typeof html2canvas === 'undefined' || !window.jspdf) {
            alert('The PDF engine failed to load (no internet connection to the CDN?). Use the "Print / Save as PDF" button instead — it works completely offline.');
            return;
        }
        showLoading('COMPILING DOCUMENT...');
        try {
            await withFullSizeFrame(async () => {
                showLoading('RENDERING A4 CANVAS...');
                const { pdf, name } = await compileCoverPdf();
                showLoading('SAVING PDF FILE...');
                if (window.SynapseBridge) {
                    try { await window.SynapseBridge.saveCoverPage(new Uint8Array(pdf.output('arraybuffer')), name); } catch (_) {}
                }
                pdf.save(name);
            });
        } catch (err) {
            console.error(err);
            alert('Something went wrong generating the PDF. If this page was opened directly as a local file, try serving it through a local server (e.g. VS Code Live Server) instead — or use "Print / Save as PDF" below.');
        } finally {
            hideLoading();
        }
    });

    const sendBtn = el('sendToPdfStudioBtn');
    if (sendBtn) {
        sendBtn.addEventListener('click', async () => {
            if (typeof html2canvas === 'undefined' || !window.jspdf) {
                alert('PDF libraries failed to load. Check your internet connection.');
                return;
            }
            showLoading('SENDING TO PDF STUDIO...');
            try {
                await withFullSizeFrame(async () => {
                    const { pdf, name } = await compileCoverPdf();
                    const bytes = new Uint8Array(pdf.output('arraybuffer'));
                    await window.SynapseBridge.saveCoverPage(bytes, name);
                });
                window.location.href = '../pdf-studio/index.html?attach=cover';
            } catch (err) {
                console.error(err);
                alert('Could not send cover page to PDF Studio.');
            } finally {
                hideLoading();
            }
        });
    }

    el('printBtn').addEventListener('click', () => {
        window.print();
    });

    // ---------- Saved Default Profile ----------
    let statusTimer = null;
    function flashProfileStatus(msg, isLive = true) {
        const badge = el('profileStatus');
        if (!badge) return;
        badge.textContent = msg;
        badge.className = isLive ? 'badge badge-live' : 'badge';
        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => badge.classList.add('hidden'), 2600);
    }

    function saveDefaultProfile() {
        const profile = {
            instituteSelect: el('instituteSelect').value,
            customInstituteName: el('customInstituteName').value.trim(),
            department: el('department').value,
            customDepartment: el('customDepartment').value.trim(),
            levelTerm: el('levelTerm').value,
            studentName: el('studentName').value.trim(),
            studentId: el('studentId').value.trim(),
            section: el('section').value.trim(),
            accentColor: currentAccentColor,
            includeCredit: el('includeCredit').checked
        };
        try {
            localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
            flashProfileStatus('Saved ✓', true);
        } catch (err) {
            flashProfileStatus('Storage full', false);
        }
    }

    function loadDefaultProfile() {
        try {
            const raw = localStorage.getItem(PROFILE_KEY);
            if (!raw) return false;
            const p = JSON.parse(raw);
            if (p.instituteSelect) el('instituteSelect').value = p.instituteSelect;
            if (p.customInstituteName !== undefined) el('customInstituteName').value = p.customInstituteName;
            if (p.department) el('department').value = p.department;
            if (p.customDepartment !== undefined) el('customDepartment').value = p.customDepartment;
            if (p.levelTerm) el('levelTerm').value = p.levelTerm;
            if (p.studentName !== undefined) el('studentName').value = p.studentName;
            if (p.studentId !== undefined) el('studentId').value = p.studentId;
            if (p.section !== undefined) el('section').value = p.section;
            if (p.accentColor) {
                currentAccentColor = p.accentColor;
                document.querySelectorAll('#colorSwatches .swatch').forEach((s) => {
                    s.classList.toggle('active', s.dataset.color === currentAccentColor);
                });
            }
            if (p.includeCredit !== undefined) el('includeCredit').checked = !!p.includeCredit;
            if (el('instituteSelect').value === 'custom') currentLogoSrc = '';
            flashProfileStatus('Profile loaded', true);
            return true;
        } catch (_) {
            return false;
        }
    }

    el('saveProfileBtn').addEventListener('click', saveDefaultProfile);
    el('clearProfileBtn').addEventListener('click', () => {
        localStorage.removeItem(PROFILE_KEY);
        flashProfileStatus('Cleared', false);
    });

    // ---------- Multiple Saved Groups (Names + Rolls / Rolls Only) ----------
    function getSavedGroups() {
        try {
            const parsed = JSON.parse(localStorage.getItem(GROUPS_KEY) || '[]');
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function setSavedGroups(groups) {
        try {
            localStorage.setItem(GROUPS_KEY, JSON.stringify(groups));
        } catch (_) {}
    }

    function renderSavedGroups() {
        const list = el('savedGroupsList');
        const count = el('savedGroupCount');
        if (!list) return;
        const groups = getSavedGroups();
        if (count) count.textContent = `${groups.length} saved`;
        if (!groups.length) {
            list.innerHTML = '<span class="hint-inline">No saved groups yet. Add lab mates below and save them as a preset.</span>';
            return;
        }
        list.innerHTML = groups.map((g) => `
            <span class="saved-group-pill" data-id="${escapeHtml(g.id)}">
                <button type="button" class="load-grp" data-load-id="${escapeHtml(g.id)}" title="Click to load this group">${escapeHtml(g.name)}</button>
                <button type="button" class="del-grp" data-del-id="${escapeHtml(g.id)}" title="Delete group">&times;</button>
            </span>
        `).join('');
    }

    el('saveGroupBtn').addEventListener('click', () => {
        const nameInput = el('newGroupName');
        const name = nameInput.value.trim();
        if (!name) {
            nameInput.focus();
            flashProfileStatus('Enter a group name', false);
            return;
        }
        const mode = el('groupMode').value;
        const entry = {
            id: `grp_${Date.now()}`,
            name,
            mode,
            members: groupMembers.filter((m) => (m.name && m.name.trim()) || (m.roll && m.roll.trim())),
            rollsText: el('groupRolls').value.trim(),
            rollsPerRow: parseInt(el('rollsPerRow').value, 10) || 5
        };
        const groups = getSavedGroups().filter((g) => g.name.toLowerCase() !== name.toLowerCase());
        groups.unshift(entry);
        setSavedGroups(groups);
        nameInput.value = '';
        renderSavedGroups();
        flashProfileStatus(`Saved "${name}"`, true);
    });

    el('savedGroupsList').addEventListener('click', (e) => {
        const loadBtn = e.target.closest('button[data-load-id]');
        if (loadBtn) {
            const grp = getSavedGroups().find((g) => g.id === loadBtn.dataset.loadId);
            if (!grp) return;
            el('isGroup').checked = true;
            el('groupMode').value = grp.mode || 'members';
            if (grp.mode === 'rolls') {
                el('groupRolls').value = grp.rollsText || '';
                el('rollsPerRow').value = grp.rollsPerRow || 5;
            } else {
                groupMembers = (grp.members && grp.members.length)
                    ? grp.members.map((m) => ({ name: m.name || '', roll: m.roll || '' }))
                    : [{ name: '', roll: '' }];
                renderMemberEditor();
            }
            render();
            flashProfileStatus(`Loaded "${grp.name}"`, true);
            return;
        }
        const delBtn = e.target.closest('button[data-del-id]');
        if (delBtn) {
            const groups = getSavedGroups().filter((g) => g.id !== delBtn.dataset.delId);
            setSavedGroups(groups);
            renderSavedGroups();
        }
    });

    populateSelects();
    loadDefaultProfile();
    renderMemberEditor();
    renderSavedGroups();
    render();
})();
