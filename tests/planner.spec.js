import { test, expect } from '@playwright/test';

test.describe('PDS Planner', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.dates-grid');
  });

  // ── 1. 기본 렌더링 ───────────────────────────────────────────────────────────
  test('앱이 정상 로드되고 3개 날짜 컬럼이 보인다', async ({ page }) => {
    const columns = page.locator('.date-column');
    await expect(columns).toHaveCount(3);
  });

  test('오늘 날짜 컬럼이 강조 표시된다', async ({ page }) => {
    await expect(page.locator('.date-column.today')).toHaveCount(1);
    await expect(page.locator('.today-label')).toContainText('오늘');
  });

  test('PLAN / DO 탭이 각 컬럼에 존재한다', async ({ page }) => {
    const planBtns = page.locator('.tab-btn', { hasText: 'PLAN' });
    const doBtns   = page.locator('.tab-btn', { hasText: 'DO' });
    await expect(planBtns).toHaveCount(3);
    await expect(doBtns).toHaveCount(3);
  });

  test('08:00 ~ 21:00 시간 레이블이 렌더링된다', async ({ page }) => {
    const firstCol = page.locator('.date-column').first();
    // 정확히 '8:00'만 매치 (18:00 제외)
    await expect(firstCol.locator('.time-label').filter({ hasText: /^8:00$/ }).first()).toBeVisible();
    await expect(firstCol.locator('.time-label').filter({ hasText: /^21:00$/ }).first()).toBeVisible();
  });

  // ── 2. 탭 전환 ───────────────────────────────────────────────────────────────
  test('DO 탭을 클릭하면 active 상태로 바뀐다', async ({ page }) => {
    const firstCol  = page.locator('.date-column').first();
    const doBtn     = firstCol.locator('.tab-btn', { hasText: 'DO' });
    await doBtn.click();
    await expect(doBtn).toHaveClass(/active/);
  });

  test('PLAN/DO 탭은 날짜별로 독립적으로 전환된다', async ({ page }) => {
    const cols = page.locator('.date-column');
    // 첫 번째 컬럼만 DO로 전환
    await cols.nth(0).locator('.tab-btn', { hasText: 'DO' }).click();
    await expect(cols.nth(0).locator('.tab-btn.active')).toHaveText('DO');
    // 두 번째 컬럼은 여전히 PLAN
    await expect(cols.nth(1).locator('.tab-btn.active')).toHaveText('PLAN');
  });

  // ── 3. 할 일 입력 유지 ──────────────────────────────────────────────────────
  test('할 일을 입력하면 3초 후에도 사라지지 않는다', async ({ page }) => {
    const firstInput = page.locator('.task-name-input').first();
    await firstInput.fill('머신러닝 공부');
    await expect(firstInput).toHaveValue('머신러닝 공부');
    // 3초 대기 (polling 2번 발생)
    await page.waitForTimeout(3500);
    await expect(firstInput).toHaveValue('머신러닝 공부');
  });

  test('PLAN/DO 탭 전환 후에도 각 탭의 할 일이 유지된다', async ({ page }) => {
    const firstCol   = page.locator('.date-column').first();
    const planInput  = firstCol.locator('.task-name-input').first();

    await planInput.fill('PLAN 항목');
    // DO 탭으로 전환 후 입력
    await firstCol.locator('.tab-btn', { hasText: 'DO' }).click();
    const doInput = firstCol.locator('.task-name-input').first();
    await doInput.fill('DO 항목');

    // 다시 PLAN으로
    await firstCol.locator('.tab-btn', { hasText: 'PLAN' }).click();
    await expect(firstCol.locator('.task-name-input').first()).toHaveValue('PLAN 항목');

    // 다시 DO로
    await firstCol.locator('.tab-btn', { hasText: 'DO' }).click();
    await expect(firstCol.locator('.task-name-input').first()).toHaveValue('DO 항목');
  });

  // ── 4. 셀 색칠 유지 ─────────────────────────────────────────────────────────
  test('셀을 클릭하면 색이 칠해진다', async ({ page }) => {
    const cell = page.locator('.grid-cell').first();
    await cell.dispatchEvent('mousedown', { button: 0 });
    await cell.dispatchEvent('mouseup');
    // 색상 팝업이 뜬다
    await expect(page.locator('.color-picker-popup')).toBeVisible();
  });

  test('색상 팝업에서 색상을 선택하면 셀에 배경이 적용된다', async ({ page }) => {
    const cell = page.locator('.grid-cell').first();
    await cell.dispatchEvent('mousedown', { button: 0 });
    await cell.dispatchEvent('mouseup', { clientX: 400, clientY: 300 });
    await page.waitForSelector('.color-picker-popup');

    // 첫 번째 색상 스와치 클릭
    await page.locator('.color-swatch').first().click();

    // 팝업이 닫힌다
    await expect(page.locator('.color-picker-popup')).not.toBeVisible();

    // 셀에 background가 적용됐는지 확인
    const bg = await cell.evaluate(el => el.style.background || el.style.backgroundColor);
    expect(bg).not.toBe('');
  });

  test('셀 색칠 후 3초가 지나도 색상이 유지된다', async ({ page }) => {
    const cell = page.locator('.grid-cell').first();
    await cell.dispatchEvent('mousedown', { button: 0 });
    await cell.dispatchEvent('mouseup', { clientX: 400, clientY: 300 });
    await page.waitForSelector('.color-picker-popup');
    await page.locator('.color-swatch').first().click();

    const bgBefore = await cell.evaluate(el => el.style.background);
    expect(bgBefore).not.toBe('');

    // polling 2회 이상 대기
    await page.waitForTimeout(5000);

    const bgAfter = await cell.evaluate(el => el.style.background);
    expect(bgAfter).toBe(bgBefore); // 색상이 그대로여야 한다
  });

  // ── 5. 날짜 탐색 ────────────────────────────────────────────────────────────
  test('오른쪽 버튼 클릭 시 날짜 오프셋이 +1 된다', async ({ page }) => {
    const grid = page.locator('.dates-grid');
    await expect(grid).toHaveAttribute('data-offset', '0');

    await page.getByTestId('nav-next').click();
    await expect(grid).toHaveAttribute('data-offset', '1');
  });

  test('오른쪽 → 왼쪽 버튼 클릭 시 오프셋이 0으로 돌아온다', async ({ page }) => {
    const grid = page.locator('.dates-grid');
    await page.getByTestId('nav-next').click();
    await expect(grid).toHaveAttribute('data-offset', '1');

    await page.getByTestId('nav-prev').click();
    await expect(grid).toHaveAttribute('data-offset', '0');
  });

  // ── 6. SEE 패널 ─────────────────────────────────────────────────────────────
  test('SEE 패널 토글 버튼이 존재한다', async ({ page }) => {
    await expect(page.locator('.see-toggle-btn')).toBeVisible();
  });

  test('SEE 버튼 클릭 시 패널이 열린다', async ({ page }) => {
    await page.locator('.see-toggle-btn').click();
    const panel = page.locator('.see-panel');
    await expect(panel).toHaveClass(/open/);
  });

  test('SEE 패널 다시 클릭 시 닫힌다', async ({ page }) => {
    await page.locator('.see-toggle-btn').click();
    await page.locator('.see-toggle-btn').click();
    await expect(page.locator('.see-panel')).not.toHaveClass(/open/);
  });

  test('SEE 패널에 MCP 프롬프트 카드가 4개 있다', async ({ page }) => {
    await page.locator('.see-toggle-btn').click();
    await expect(page.locator('.prompt-card')).toHaveCount(4);
  });

  test('MCP 프롬프트 복사 버튼이 동작한다', async ({ page }) => {
    await page.locator('.see-toggle-btn').click();
    // 클립보드 권한 부여
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.locator('.prompt-copy-btn').first().click();
    const clipText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipText.length).toBeGreaterThan(0);
  });

});
