// Supabase 공개 설정 반환 (anon key는 공개 가능)
// SUPABASE_URL 환경변수가 비어도 로그인이 죽지 않도록 공개 프로젝트 URL 폴백
var FALLBACK_URL = 'https://iodnidrdwebakwhyikgp.supabase.co';
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({
    url: process.env.SUPABASE_URL || FALLBACK_URL,
    anonKey: process.env.SUPABASE_ANON_KEY || '',
  });
};
