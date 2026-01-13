// NEIS API 설정
const NEIS_API_BASE = 'https://open.neis.go.kr/hub';

// DOM 요소
const dateBadge = document.getElementById('dateBadge');
const schoolSearch = document.getElementById('schoolSearch');
const searchBtn = document.getElementById('searchBtn');
const searchResults = document.getElementById('searchResults');
const selectedSchool = document.getElementById('selectedSchool');
const menuList = document.getElementById('menuList');
const loading = document.getElementById('loading');
const calorieInfo = document.getElementById('calorieInfo');

// 현재 선택된 학교 정보
let currentSchool = null;

// 오늘 날짜 설정
function setTodayDate() {
    const today = new Date();
    const options = { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric', 
        weekday: 'long' 
    };
    dateBadge.textContent = today.toLocaleDateString('ko-KR', options);
}

// 날짜를 YYYYMMDD 형식으로 변환
function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
}

// 학교 검색
async function searchSchool(keyword) {
    if (!keyword.trim()) {
        searchResults.classList.remove('active');
        return;
    }

    try {
        const url = `${NEIS_API_BASE}/schoolInfo?Type=json&pIndex=1&pSize=10&SCHUL_NM=${encodeURIComponent(keyword)}`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.schoolInfo) {
            const schools = data.schoolInfo[1].row;
            displaySearchResults(schools);
        } else {
            searchResults.innerHTML = '<div class="search-result-item"><div class="school-name">검색 결과가 없습니다</div></div>';
            searchResults.classList.add('active');
        }
    } catch (error) {
        console.error('학교 검색 오류:', error);
        searchResults.innerHTML = '<div class="search-result-item"><div class="school-name">검색 중 오류가 발생했습니다</div></div>';
        searchResults.classList.add('active');
    }
}

// 검색 결과 표시
function displaySearchResults(schools) {
    searchResults.innerHTML = '';
    
    schools.forEach(school => {
        const item = document.createElement('div');
        item.className = 'search-result-item';
        item.innerHTML = `
            <div class="school-name">${school.SCHUL_NM}</div>
            <div class="school-address">${school.ORG_RDNMA || school.ORG_RDNDA || ''}</div>
        `;
        item.addEventListener('click', () => selectSchool(school));
        searchResults.appendChild(item);
    });
    
    searchResults.classList.add('active');
}

// 학교 선택
function selectSchool(school) {
    currentSchool = {
        code: school.SD_SCHUL_CODE,
        officeCode: school.ATPT_OFCDC_SC_CODE,
        name: school.SCHUL_NM
    };
    
    // 로컬 스토리지에 저장
    localStorage.setItem('selectedSchool', JSON.stringify(currentSchool));
    
    selectedSchool.innerHTML = `🏫 ${school.SCHUL_NM}`;
    selectedSchool.classList.add('active');
    searchResults.classList.remove('active');
    schoolSearch.value = '';
    
    // 급식 정보 조회
    fetchMealInfo();
}

// 급식 정보 조회
async function fetchMealInfo() {
    if (!currentSchool) return;
    
    showLoading(true);
    menuList.innerHTML = '';
    calorieInfo.classList.remove('active');
    
    const today = formatDate(new Date());
    
    try {
        const url = `${NEIS_API_BASE}/mealServiceDietInfo?Type=json&pIndex=1&pSize=100&ATPT_OFCDC_SC_CODE=${currentSchool.officeCode}&SD_SCHUL_CODE=${currentSchool.code}&MLSV_YMD=${today}`;
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.mealServiceDietInfo) {
            const meals = data.mealServiceDietInfo[1].row;
            displayMealInfo(meals);
        } else {
            showNoMeal();
        }
    } catch (error) {
        console.error('급식 정보 조회 오류:', error);
        showError();
    }
}

// 급식 정보 표시
function displayMealInfo(meals) {
    showLoading(false);
    
    // 중식 우선, 없으면 첫 번째 급식
    let meal = meals.find(m => m.MMEAL_SC_NM === '중식') || meals[0];
    
    // 메뉴 파싱 (HTML 태그 및 알레르기 정보 제거)
    const menuItems = meal.DDISH_NM
        .split('<br/>')
        .map(item => item.replace(/<[^>]*>/g, '').replace(/\([^)]*\)/g, '').trim())
        .filter(item => item);
    
    menuList.innerHTML = '';
    menuItems.forEach((item, index) => {
        const li = document.createElement('li');
        li.textContent = item;
        li.style.animationDelay = `${index * 0.1}s`;
        menuList.appendChild(li);
    });
    
    // 칼로리 정보
    if (meal.CAL_INFO) {
        calorieInfo.innerHTML = `오늘의 열량: <span>${meal.CAL_INFO}</span>`;
        calorieInfo.classList.add('active');
    }
}

// 급식 없음 표시
function showNoMeal() {
    showLoading(false);
    menuList.innerHTML = `
        <div class="no-meal">
            <div class="emoji">😴</div>
            <p>오늘은 급식이 없어요!<br>주말이거나 방학일 수 있어요.</p>
        </div>
    `;
}

// 에러 표시
function showError() {
    showLoading(false);
    menuList.innerHTML = `
        <div class="no-meal">
            <div class="emoji">😥</div>
            <p>급식 정보를 불러오는데<br>문제가 발생했어요.</p>
        </div>
    `;
}

// 로딩 표시
function showLoading(show) {
    loading.style.display = show ? 'flex' : 'none';
    if (show) {
        loading.querySelector('p').textContent = '급식 정보를 불러오는 중...';
    }
}

// 이벤트 리스너
searchBtn.addEventListener('click', () => searchSchool(schoolSearch.value));

schoolSearch.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        searchSchool(schoolSearch.value);
    }
});

schoolSearch.addEventListener('input', (e) => {
    if (e.target.value.length >= 2) {
        // 디바운스 적용
        clearTimeout(window.searchTimeout);
        window.searchTimeout = setTimeout(() => {
            searchSchool(e.target.value);
        }, 300);
    } else {
        searchResults.classList.remove('active');
    }
});

// 검색 결과 외부 클릭 시 닫기
document.addEventListener('click', (e) => {
    if (!e.target.closest('.school-selector')) {
        searchResults.classList.remove('active');
    }
});

// 초기화
function init() {
    setTodayDate();
    
    // 저장된 학교 정보 불러오기
    const savedSchool = localStorage.getItem('selectedSchool');
    if (savedSchool) {
        currentSchool = JSON.parse(savedSchool);
        selectedSchool.innerHTML = `🏫 ${currentSchool.name}`;
        selectedSchool.classList.add('active');
        fetchMealInfo();
    }
}

init();
