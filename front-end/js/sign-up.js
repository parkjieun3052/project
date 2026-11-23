const form = document.getElementById('signUpForm');
const role = document.getElementById('role');
const clientSection = document.getElementById('clientSection');
const counselorSection = document.getElementById('counselorSection');
const formError = document.getElementById('formError');

const clientFields = [
    document.getElementById('clientGoal'),
    document.getElementById('clientAge'),
    document.getElementById('clientType'),
    document.getElementById('clientTime')
];

const counselorFields = [
    document.getElementById('counselorSpecialty'),
    document.getElementById('counselorCareer'),
    document.getElementById('counselorTime')
];

function setRoleView(selectedRole) {
    const isClient = selectedRole === 'client';

    clientSection.classList.toggle('hidden', !isClient);
    counselorSection.classList.toggle('hidden', isClient);

    clientFields.forEach((field) => {
        field.required = isClient;
    });

    counselorFields.forEach((field) => {
        field.required = !isClient;
    });
}

role.addEventListener('change', () => {
    setRoleView(role.value);
    formError.textContent = '';
});

form.addEventListener('submit', (event) => {
    event.preventDefault();
    formError.textContent = '';

    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    if (password !== confirmPassword) {
        formError.textContent = '비밀번호가 일치하지 않습니다.';
        return;
    }

    if (!form.checkValidity()) {
        formError.textContent = '필수 항목을 모두 입력해 주세요.';
        form.reportValidity();
        return;
    }

    alert('회원가입 정보가 정상적으로 입력되었습니다.');
});

setRoleView(role.value);
