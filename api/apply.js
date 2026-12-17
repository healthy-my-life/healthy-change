import crypto from 'crypto';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { name, phone, checkedItems } = req.body || {};
  if (!name || !phone) {
    return res.status(400).json({ error: '이름과 연락처를 입력해 주세요.' });
  }

  const apiKey = process.env.SOLAPI_API_KEY;
  const apiSecret = process.env.SOLAPI_API_SECRET;
  const sender = process.env.SOLAPI_SENDER;
  const receiver = process.env.RECEIVER_PHONE;

  if (!apiKey || !apiSecret || !sender || !receiver) {
    return res.status(500).json({ error: '문자 발송 설정이 아직 완료되지 않았습니다.' });
  }

  const date = new Date().toISOString();
  const salt = crypto.randomBytes(16).toString('hex');
  const signature = crypto
    .createHmac('sha256', apiSecret)
    .update(date + salt)
    .digest('hex');

  const itemsText = Array.isArray(checkedItems) && checkedItems.length > 0
    ? checkedItems.join(', ')
    : '없음';

  const text = [
    '[건강한 변화 신청]',
    `이름: ${name}`,
    `연락처: ${phone}`,
    `체크(${Array.isArray(checkedItems) ? checkedItems.length : 0}개): ${itemsText}`
  ].join('\n');

  const response = await fetch('https://api.solapi.com/messages/v4/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `HMAC-SHA256 apiKey=${apiKey}, date=${date}, salt=${salt}, signature=${signature}`
    },
    body: JSON.stringify({
      message: {
        to: receiver.replace(/[^0-9]/g, ''),
        from: sender.replace(/[^0-9]/g, ''),
        text
      }
    })
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    return res.status(502).json({ error: result.errorMessage || '문자 발송 실패' });
  }

  return res.status(200).json({ ok: true });
}
