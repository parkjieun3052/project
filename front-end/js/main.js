for (const link of document.querySelectorAll('.inactive-link')) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    alert('해당 기능은 아직 준비 중입니다.');
  });
}
