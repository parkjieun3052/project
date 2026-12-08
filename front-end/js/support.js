const fallbackPrograms = [
	{
		title: '전국민 마음투자 지원사업',
		scope: '국가',
		region: '전국',
		ages: ['청년', '성인', '중장년'],
		target: '청년, 성인',
		support: '전문 심리상담 8회 바우처 지원',
		period: '상시 접수',
		status: '접수중',
		apply: '복지로 또는 주민센터 방문 신청',
		docs: '신분증, 건강보험 자격확인서',
		contact: '보건복지상담센터 129'
	},
	{
		title: '청소년상담복지센터 연계 지원',
		scope: '국가',
		region: '전국',
		ages: ['청소년', '보호자'],
		target: '청소년, 보호자',
		support: '개인상담 및 위기개입 프로그램',
		period: '연중 상시',
		status: '접수중',
		apply: '청소년전화 1388 또는 지역 센터 접수',
		docs: '기본 상담신청서',
		contact: '청소년전화 1388'
	},
	{
		title: '서울시 청년 마음건강 지원',
		scope: '지자체',
		region: '서울',
		ages: ['청년'],
		target: '만 19~39세 청년',
		support: '심층상담 및 맞춤형 심리지원 프로그램',
		period: '분기별 모집',
		status: '접수중',
		apply: '서울시 청년몽땅정보통 온라인 신청',
		docs: '신분증, 거주지 증빙',
		contact: '다산콜센터 120'
	},
	{
		title: '아동·청소년 정서발달 바우처',
		scope: '국가',
		region: '전국',
		ages: ['아동', '청소년'],
		target: '만 7~18세 아동·청소년',
		support: '정서·행동 발달 프로그램 및 상담 연계',
		period: '연중 지자체 공고',
		status: '접수중',
		apply: '주민센터 또는 복지로 신청',
		docs: '보호자 신분증, 기본 증빙서류',
		contact: '보건복지상담센터 129'
	}
];

const env = import.meta.env || {};
const API_TIMEOUT_MS = Number(env.VITE_PUBLIC_DATA_TIMEOUT_MS || 8000);
const SUPPORT_PROXY_ENDPOINT = env.VITE_SUPPORT_PROXY_ENDPOINT || '/api/support';
const SUPPORT_ROWS_PER_PAGE = Math.max(1, Number(env.VITE_SUPPORT_ROWS_PER_PAGE || 100));
const SUPPORT_MAX_PAGES = Math.max(1, Number(env.VITE_SUPPORT_MAX_PAGES || 5));
const COUNSELING_TYPE_PATTERN = /상담|심리|정신건강/;
const NATIONAL_KEYWORDS = String(env.VITE_WELFARE_SEARCH_WORDS || '심리상담,마음건강,정신건강')
	.split(',')
	.map((keyword) => keyword.trim())
	.filter(Boolean);
const NATIONAL_THEMES = String(env.VITE_WELFARE_THEME_CODES || '')
	.split(',')
	.map((theme) => theme.trim())
	.filter(Boolean);

const SOURCE_CONFIGS = [
	...NATIONAL_KEYWORDS.map((searchWrd) => ({
		api: 'welfareList',
		sourceType: 'nationalWelfare',
		defaultRegion: '전국',
		params: {
			srchKeyCode: '003',
			searchWrd,
			pageNo: '1',
			numOfRows: String(SUPPORT_ROWS_PER_PAGE)
		}
	})),
	...NATIONAL_THEMES.map((intrsThemaArray) => ({
		api: 'welfareList',
		sourceType: 'nationalWelfare',
		defaultRegion: '전국',
		params: {
			srchKeyCode: '003',
			intrsThemaArray,
			pageNo: '1',
			numOfRows: String(SUPPORT_ROWS_PER_PAGE)
		}
	}))
];

let programs = [...fallbackPrograms];

const supportGrid = document.getElementById('supportGrid');
const supportRefreshButton = document.getElementById('supportRefreshButton');
const supportResultText = document.getElementById('supportResultText');
const programCount = document.getElementById('programCount');
const SUPPORT_STATUS_MESSAGE = '지원사업 최신목록을 불러오는 중입니다.';

function pickValue(record, keys, fallback = '') {
	for (const key of keys) {
		const value = record?.[key];
		if (value !== undefined && value !== null && String(value).trim()) {
			return String(value).trim();
		}
	}
	return fallback;
}

function inferAges(targetText) {
	const text = String(targetText || '');
	const ages = [];

	if (/아동|유아|초등/.test(text)) {
		ages.push('아동');
	}
	if (/청소년|중고생|학생/.test(text)) {
		ages.push('청소년');
	}
	if (/청년/.test(text)) {
		ages.push('청년');
	}
	if (/성인/.test(text)) {
		ages.push('성인');
	}
	if (/중장년|장년|노년|어르신|고령/.test(text)) {
		ages.push('중장년');
	}
	if (/보호자|부모|양육자/.test(text)) {
		ages.push('보호자');
	}

	if (ages.length) {
		return ages;
	}

	return [];
}

function findFirstArray(node) {
	if (Array.isArray(node) && node.length > 0 && typeof node[0] === 'object') {
		return node;
	}
	if (!node || typeof node !== 'object') {
		return null;
	}

	for (const value of Object.values(node)) {
		const found = findFirstArray(value);
		if (found) {
			return found;
		}
	}

	return null;
}

function parseXmlItems(xmlText) {
	const parser = new DOMParser();
	const xml = parser.parseFromString(xmlText, 'application/xml');
	const parserError = xml.querySelector('parsererror');
	if (parserError) {
		return { records: [], totalCount: 0, resultCode: '', resultMsg: '' };
	}

	const resultCode = (xml.querySelector('resultCode')?.textContent || '').trim();
	const resultMsg = (xml.querySelector('resultMsg')?.textContent || '').trim();
	const totalCount = Number((xml.querySelector('totalCount')?.textContent || '0').trim() || 0);

	const itemElements = [
		...xml.querySelectorAll('item'),
		...xml.querySelectorAll('servList')
	];

	const records = itemElements.map((item) => {
		const data = {};
		for (const child of [...item.children]) {
			data[child.tagName] = child.textContent?.trim() || '';
		}
		return data;
	});

	return { records, totalCount, resultCode, resultMsg };
}

function findFirstValue(node, keys) {
	if (!node || typeof node !== 'object') {
		return '';
	}

	for (const key of keys) {
		const value = node[key];
		if (value !== undefined && value !== null && String(value).trim()) {
			return String(value).trim();
		}
	}

	for (const value of Object.values(node)) {
		if (value && typeof value === 'object') {
			const found = findFirstValue(value, keys);
			if (found) {
				return found;
			}
		}
	}

	return '';
}

function classifyScope(regionText) {
	const normalized = String(regionText || '').trim();
	if (!normalized || normalized === '전국') {
		return '국가';
	}
	return '지자체';
}

function parseDateValue(rawDate) {
	const digits = String(rawDate ?? '').replace(/\D/g, '');
	if (digits.length !== 8) {
		return null;
	}

	const year = Number(digits.slice(0, 4));
	const month = Number(digits.slice(4, 6));
	const day = Number(digits.slice(6, 8));
	if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
		return null;
	}

	return new Date(year, month - 1, day);
}

function formatDateValue(rawDate) {
	const digits = String(rawDate ?? '').replace(/\D/g, '');
	if (digits.length !== 8) {
		return '';
	}
	return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6, 8)}`;
}

function buildPeriod(startDateRaw, finishDateRaw) {
	const start = formatDateValue(startDateRaw);
	const finish = formatDateValue(finishDateRaw);
	if (start && finish) {
		return `${start} ~ ${finish}`;
	}
	if (start) {
		return `${start} ~`;
	}
	if (finish) {
		return `~ ${finish}`;
	}
	return '모집 공고 확인';
}

function getApplicationStatus(startDateRaw, finishDateRaw) {
	const today = new Date();
	today.setHours(0, 0, 0, 0);

	const startDate = parseDateValue(startDateRaw);
	const finishDate = parseDateValue(finishDateRaw);

	if (finishDate && finishDate < today) {
		return '접수마감';
	}
	if (startDate && startDate > today) {
		return '접수예정';
	}
	return '접수중';
}

function isCounselingProgram(program) {
	const text = `${program.serviceTypeName || ''} ${program.title || ''} ${program.support || ''}`;
	return COUNSELING_TYPE_PATTERN.test(text);
}

function sanitizeBokjiroUrl(rawUrl) {
	const value = String(rawUrl || '').trim();
	if (!value) {
		return '';
	}

	try {
		const parsed = new URL(value);
		const host = parsed.hostname.toLowerCase();
		if (parsed.protocol === 'https:' && (host === 'www.bokjiro.go.kr' || host === 'bokjiro.go.kr')) {
			return parsed.toString();
		}
		return '';
	} catch {
		return '';
	}
}

async function fetchSource(config) {
	if (!config.api) {
		return [];
	}

	const requestPage = async (pageNo) => {
		const url = new URL(SUPPORT_PROXY_ENDPOINT, window.location.origin);
		url.searchParams.set('api', config.api);
		const query = { ...(config.params || {}), pageNo: String(pageNo) };
		for (const [key, value] of Object.entries(query)) {
			if (value !== undefined && value !== null && String(value).trim()) {
				url.searchParams.set(key, String(value).trim());
			}
		}

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
		try {
			const response = await fetch(url.toString(), { signal: controller.signal });
			if (!response.ok) {
				throw new Error(`API 요청 실패 (${response.status})`);
			}

			const contentType = response.headers.get('content-type') || '';
			if (contentType.includes('application/json')) {
				const json = await response.json();
				const resultCode = findFirstValue(json, ['resultCode']);
				if (resultCode && resultCode !== '0' && resultCode !== '00') {
					throw new Error(`API 오류(${resultCode}): ${findFirstValue(json, ['resultMsg']) || '원인 미상'}`);
				}
				return {
					records: findFirstArray(json) || [],
					totalCount: Number(findFirstValue(json, ['totalCount', 'totCnt']) || 0)
				};
			}

			const text = await response.text();
			const xmlParsed = parseXmlItems(text);
			if (xmlParsed.resultCode && xmlParsed.resultCode !== '0' && xmlParsed.resultCode !== '00') {
				throw new Error(`API 오류(${xmlParsed.resultCode}): ${xmlParsed.resultMsg || '원인 미상'}`);
			}
			return { records: xmlParsed.records, totalCount: xmlParsed.totalCount };
		} catch (error) {
			if (error instanceof DOMException && error.name === 'AbortError') {
				throw new Error(`API 응답 시간 초과(${API_TIMEOUT_MS}ms)`);
			}
			throw error;
		} finally {
			clearTimeout(timeoutId);
		}
	};

	const firstPage = await requestPage(1);
	const records = [...firstPage.records];
	const totalPages = firstPage.totalCount
		? Math.ceil(firstPage.totalCount / SUPPORT_ROWS_PER_PAGE)
		: 1;
	const pageLimit = Math.min(totalPages, SUPPORT_MAX_PAGES);

	for (let page = 2; page <= pageLimit; page += 1) {
		try {
			const nextPage = await requestPage(page);
			records.push(...nextPage.records);
		} catch (error) {
			console.warn(`추가 페이지(${page}) 로딩 실패로 현재까지 데이터만 사용합니다.`, error);
			break;
		}
	}

	const normalized = records
		.map((record) => {
			const title = pickValue(record, ['servNm', 'serviceName', 'svcNm', 'title', 'programName', 'bizNm']);
			if (!title) {
				return null;
			}

			const serviceTypeName = pickValue(record, ['intrsThemaArray', 'serviceTypeName', 'servTypeNm', 'typeName'], '');
			const startDateRaw = pickValue(record, ['startDate', 'rceptBgngYmd', 'startYmd'], '');
			const finishDateRaw = pickValue(record, ['finishDate', 'rceptEndYmd', 'endYmd'], '');

			const region = pickValue(
				record,
				['sidoName', 'ctpvNm', 'sidoNm', 'region', 'areaNm', 'signguName', 'signguNm'],
				config.defaultRegion || '전국'
			);
			const targetFromArrays = [
				pickValue(record, ['lifeArray'], ''),
				pickValue(record, ['trgterIndvdlArray'], '')
			]
				.filter(Boolean)
				.join(' / ');
			const target = pickValue(
				record,
				['sprtTrgtCn', 'target', 'trgterIndvdlArrayCn', 'tgtrDtlCn', 'targetName'],
				targetFromArrays
			);
			const support = pickValue(
				record,
				['servDgst', 'alwServCn', 'support', 'intrcnCn', 'serviceTypeName'],
				serviceTypeName
			);
			const supportCycle = pickValue(record, ['sprtCycNm'], '');
			const period = supportCycle || buildPeriod(startDateRaw, finishDateRaw);
			const apply = pickValue(record, ['aplyMthCn', 'aplyMthdCn', 'apply'], '');
			const docs = pickValue(record, ['sbmsnDcmntCn', 'docs'], '');
			const contact = pickValue(
				record,
				['rprsCtadr', 'callCenterNo', 'phoneNo', 'contact', 'ownerName', 'providerName'],
				''
			);
			const operator = pickValue(record, ['jurMnofNm', 'ownerName', 'operatorName'], '');
			const sourceUrl = sanitizeBokjiroUrl(pickValue(record, ['servDtlLink'], ''));
			const baseYear = Number(pickValue(record, ['serviceYear'], String(new Date().getFullYear()))) || new Date().getFullYear();

			return {
				title,
				serviceTypeName,
				scope: classifyScope(region),
				isNational: true,
				isLocal: region !== '전국',
				region,
				ages: inferAges(target),
				target,
				support,
				supportCycle,
				period,
				status: getApplicationStatus(startDateRaw, finishDateRaw),
				apply,
				docs,
				contact,
				operator,
				sourceUrl,
				baseYear
			};
		})
		.filter(Boolean);

	const counselingOnly = normalized.filter((item) => isCounselingProgram(item));
	if (!counselingOnly.length) {
		throw new Error('상담 관련 사업을 찾지 못했습니다.');
	}

	return counselingOnly;
}

async function loadProgramsFromApi() {
	const enabledSources = SOURCE_CONFIGS.filter((source) => source.api);
	if (!enabledSources.length) {
		throw new Error('API 설정이 비어 있습니다.');
	}

	const settled = await Promise.allSettled(enabledSources.map((source) => fetchSource(source)));
	const merged = [];
	for (const result of settled) {
		if (result.status === 'fulfilled') {
			merged.push(...result.value);
		}
	}

	if (!merged.length) {
		throw new Error('상담 관련 사업을 찾지 못했습니다.');
	}

	const deduped = [];
	const seen = new Set();
	for (const item of merged) {
		const key = `${item.title}-${item.region}-${item.scope}`;
		if (!seen.has(key)) {
			seen.add(key);
			deduped.push(item);
		}
	}

	return deduped;
}

function getStatusClass(status) {
	if (status === '마감임박') {
		return 'is-close';
	}
	if (status === '접수예정') {
		return 'is-scheduled';
	}
	return 'is-open';
}

function escapeHtml(value) {
	return String(value ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function renderPrograms(list) {
	if (!supportGrid) {
		return;
	}

	if (!list.length) {
		supportGrid.innerHTML = '<p class="support-empty">표시할 지원사업이 없습니다.</p>';
		return;
	}

	supportGrid.innerHTML = list
		.map((program) => {
			const statusClass = getStatusClass(program.status);
			const scope = escapeHtml(program.scope);
			const region = escapeHtml(program.region);
			const status = escapeHtml(program.status);
			const title = escapeHtml(program.title);
			const target = escapeHtml(program.target);
			const support = escapeHtml(program.support);
			const period = escapeHtml(program.period);
			const contact = escapeHtml(program.contact);
			const apply = escapeHtml(program.apply);
			const docs = escapeHtml(program.docs);
			const operator = escapeHtml(program.operator);
			const sourceUrl = escapeHtml(program.sourceUrl);
			const baseYear = escapeHtml(program.baseYear);
			const targetSection = target ? `<p class="support-target"><strong>지원대상</strong> ${target}</p>` : '';
			const operatorSection = operator ? `<p class="support-target"><strong>운영기관</strong> ${operator}</p>` : '';
			const contactRow = contact ? `<li><strong>문의처</strong> ${contact}</li>` : '';
			const applyRow = apply ? `<p><strong>신청방법</strong> ${apply}</p>` : '';
			const docsRow = docs ? `<p><strong>준비서류</strong> ${docs}</p>` : '';
			const sourceRow = sourceUrl ? `<li><strong>출처</strong> <a href="${sourceUrl}" target="_blank" rel="noopener noreferrer">복지로 상세 보기</a></li>` : '';
			const yearRow = baseYear ? `<li><strong>기준연도</strong> ${baseYear}</li>` : '';
			const detailSection = applyRow || docsRow
				? `<details><summary>신청방법/서류 보기</summary>${applyRow}${docsRow}</details>`
				: '';
			const periodLabel = program.supportCycle ? '지원주기' : '신청기간';
			return `
				<article class="support-card">
					<div class="support-card-head">
						<span class="support-badge">${scope} · ${region}</span>
						<span class="support-state ${statusClass}">${status}</span>
					</div>
					<h3>${title}</h3>
					${operatorSection}
					${targetSection}
					<p class="support-benefit"><strong>지원내용</strong> ${support}</p>
					<ul>
						<li><strong>${periodLabel}</strong> ${period}</li>
						${yearRow}
						${sourceRow}
						${contactRow}
					</ul>
					${detailSection}
				</article>
			`;
		})
		.join('');

}

function updateProgramCount() {
	if (programCount) {
		programCount.textContent = String(programs.length);
	}
}

async function refreshPrograms() {
	if (supportRefreshButton) {
		supportRefreshButton.disabled = true;
	}
	if (supportResultText) {
		supportResultText.textContent = SUPPORT_STATUS_MESSAGE;
	}

	try {
		programs = await loadProgramsFromApi();
		renderPrograms(programs);
	} catch (error) {
		console.error(error);
		programs = fallbackPrograms;
		renderPrograms(programs);
	} finally {
		updateProgramCount();
		if (supportResultText) {
			supportResultText.textContent = '';
		}
		if (supportRefreshButton) {
			supportRefreshButton.disabled = false;
		}
	}
}

if (supportRefreshButton) {
	supportRefreshButton.addEventListener('click', refreshPrograms);
}

renderPrograms(programs);
updateProgramCount();
if (supportResultText) {
	supportResultText.textContent = '';
}
refreshPrograms();