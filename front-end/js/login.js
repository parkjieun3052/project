const loginForm = document.getElementById('loginForm');
const goSignUpButton = document.getElementById('goSignUpButton');
const loginError = document.getElementById('loginError');

loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    loginError.textContent = '';

    if (!loginForm.checkValidity()) {
        loginError.textContent = '아이디와 비밀번호를 입력해 주세요.';
        loginForm.reportValidity();
        return;
    }

    alert('로그인 요청이 접수되었습니다.');
});

goSignUpButton.addEventListener('click', () => {
    window.location.href = 'sign-up.html';
});
