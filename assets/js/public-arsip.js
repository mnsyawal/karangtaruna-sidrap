let allArsipData = [];
let currentArsipPage = 1;
const itemsPerPage = 10;

document.addEventListener("DOMContentLoaded", () => {
    localStorage.removeItem('KT_CACHE_getArsip_{"page":1,"limit":1000}');

    if (!getToken()) {
        showLockedView();
        return;
    }

    showArsipContent();
    initArsip();

    const searchInput = document.getElementById('searchArsip');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const keyword = e.target.value.toLowerCase();
            const filteredData = allArsipData.filter(item =>
                (item.nomor_surat && item.nomor_surat.toLowerCase().includes(keyword)) ||
                (item.perihal && item.perihal.toLowerCase().includes(keyword))
            );
            currentArsipPage = 1;
            renderArsipTable(filteredData, currentArsipPage);
        });
    }
});

function showLockedView() {
    const locked = document.getElementById('arsipLockedView');
    const main = document.getElementById('arsipMainContent');
    if (main) main.classList.add('d-none');
    if (locked) locked.classList.remove('d-none');
    allArsipData = [];
}

function showArsipContent() {
    const locked = document.getElementById('arsipLockedView');
    const main = document.getElementById('arsipMainContent');
    if (locked) locked.classList.add('d-none');
    if (main) main.classList.remove('d-none');
}

async function initArsip() {
    const container = document.getElementById('arsipContainer');

    const response = await fetchAPI('getArsip', { page: 1, limit: 1000 }, false);

    if (response && response.error_code === 'UNAUTHORIZED') {
        localStorage.removeItem('KT_TOKEN');
        localStorage.removeItem('KT_USER');
        updatePublicAuthNav();
        showLockedView();
        return;
    }

    if (!response || !response.success || !Array.isArray(response.data) || response.data.length === 0) {
        container.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">Belum ada arsip tersedia.</td></tr>`;
        return;
    }

    allArsipData = response.data;
    renderArsipTable(allArsipData, currentArsipPage);
}

function renderArsipTable(data, page) {
    const container = document.getElementById('arsipContainer');
    container.innerHTML = '';

    if (data.length === 0) {
        container.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">Arsip tidak ditemukan.</td></tr>`;
        document.getElementById('paginationArsip').innerHTML = '';
        return;
    }

    const startIndex = (page - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedData = data.slice(startIndex, endIndex);
    const totalPages = Math.ceil(data.length / itemsPerPage);

    paginatedData.forEach((item) => {
        const safeUrl = item.file_url && /^https?:\/\//i.test(item.file_url) ? item.file_url : '';
        const actionBtn = safeUrl
            ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-success text-white"><i class="fa-solid fa-download"></i> Unduh / Lihat</a>`
            : `<button class="btn btn-sm btn-secondary" disabled><i class="fa-solid fa-ban"></i> File Kosong</button>`;

        const row = `
            <tr>
                <td class="fw-bold">${escapeHtml(item.nomor_surat || '-')}</td>
                <td>${escapeHtml(item.perihal || '-')}</td>
                <td><span class="badge ${item.jenis === 'Masuk' ? 'bg-info' : 'bg-warning text-dark'}">${escapeHtml(item.jenis || '-')}</span></td>
                <td>${formatTanggal(item.tanggal)}</td>
                <td class="text-center">${actionBtn}</td>
            </tr>
        `;
        container.innerHTML += row;
    });

    renderArsipPagination(totalPages, page);
}

function renderArsipPagination(totalPages, currentPage) {
    const paginationEl = document.getElementById('paginationArsip');
    let html = '';

    if (totalPages <= 1) {
        paginationEl.innerHTML = '';
        return;
    }

    html += `<li class="page-item ${currentPage === 1 ? 'disabled' : ''}">
                <button class="page-link text-success" onclick="goToArsipPage(${currentPage - 1})">Prev</button>
             </li>`;

    for (let i = 1; i <= totalPages; i++) {
        html += `<li class="page-item ${currentPage === i ? 'active' : ''}">
                    <button class="page-link ${currentPage === i ? 'bg-success border-success text-white' : 'text-success'}" onclick="goToArsipPage(${i})">${i}</button>
                 </li>`;
    }

    html += `<li class="page-item ${currentPage === totalPages ? 'disabled' : ''}">
                <button class="page-link text-success" onclick="goToArsipPage(${currentPage + 1})">Next</button>
             </li>`;

    paginationEl.innerHTML = html;
}

window.goToArsipPage = function(page) {
    currentArsipPage = page;
    const keyword = document.getElementById('searchArsip').value.toLowerCase();

    const filteredData = allArsipData.filter(item =>
        (item.nomor_surat && item.nomor_surat.toLowerCase().includes(keyword)) ||
        (item.perihal && item.perihal.toLowerCase().includes(keyword))
    );

    renderArsipTable(filteredData, currentArsipPage);
};
