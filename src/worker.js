const DEFAULT_SOCIAL_SERVICE_BASE_URL = 'https://api.socialservice.or.kr:444/api/service';
const NATIONAL_WELFARE_BASE_URL = 'https://apis.data.go.kr/B554287/NationalWelfareInformationsV001';

const SOCIAL_API_PATH_MAP = {
  serviceType: '/common/serviceType',
  sido: '/common/sido',
  signgu: '/common/sido/signgu',
  serviceList: '/socialservice/serviceList',
  providerList: '/provider/providerList',
  qualityList: '/quality/qualityList'
};

const NATIONAL_WELFARE_APIS = {
  welfareList: {
    path: '/NationalWelfarelistV001',
    callTp: 'L',
    allowed: [
      'pageNo',
      'numOfRows',
      'srchKeyCode',
      'searchWrd',
      'lifeArray',
      'trgterIndvdlArray',
      'intrsThemaArray',
      'age',
      'onapPsbltYn',
      'orderBy'
    ]
  },
  welfareDetail: {
    path: '/NationalWelfaredetailedV001',
    callTp: 'D',
    allowed: ['servId']
  }
};

const ALLOWED_SOCIAL_PARAMS_BY_API = {
  serviceType: ['serviceTypeCode', 'serviceTypeName', '_type'],
  sido: ['sidoCode', 'sidoName', '_type'],
  signgu: ['sido', '_type'],
  serviceList: ['serviceType', 'serviceTypeCode', 'serviceTypeName', 'searchKey', 'pageNo', 'numOfRows', '_type'],
  providerList: ['sido', 'signgu', 'serviceType', 'serviceTypeName', 'providerName', 'pageNo', 'numOfRows', '_type'],
  qualityList: ['year', 'sido', 'signgu', 'pageNo', 'numOfRows', '_type']
};

const ALLOWED_LEGACY_PARAMS = ['serviceType', 'serviceTypeCode', 'serviceTypeName', 'searchKey', 'sido', 'signgu', 'year', 'providerName', 'pageNo', 'numOfRows', '_type'];

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8'
    }
  });
}

function getLegacyTargetBySource(source, env) {
  const sourceMap = {
    national: env.PUBLIC_DATA_NATIONAL_URL || '',
    local: env.PUBLIC_DATA_LOCAL_URL || '',
    youth: env.PUBLIC_DATA_YOUTH_URL || ''
  };

  return sourceMap[source] || '';
}

function parseForwardableParams(requestUrl, allowedKeys) {
  const allowed = new Set(allowedKeys);
  const params = new URLSearchParams();
  const rejected = [];

  for (const [key, value] of requestUrl.searchParams.entries()) {
    if (key === 'source' || key === 'api') {
      continue;
    }

    if (!allowed.has(key)) {
      rejected.push(key);
      continue;
    }

    params.set(key, value);
  }

  return { params, rejected };
}

function buildLegacyTargetUrl(source, requestUrl, env) {
  const targetRaw = getLegacyTargetBySource(source, env);
  if (!targetRaw) {
    return { targetUrl: null, rejected: [] };
  }

  const targetUrl = new URL(targetRaw);
  const { params, rejected } = parseForwardableParams(requestUrl, ALLOWED_LEGACY_PARAMS);

  for (const [key, value] of params.entries()) {
    targetUrl.searchParams.set(key, value);
  }

  const keyParamName = env.DATA_API_KEY_PARAM || 'ServiceKey';
  if (env.DATA_API_KEY) {
    targetUrl.searchParams.set(keyParamName, env.DATA_API_KEY);
  }

  return { targetUrl, rejected };
}

function buildSocialTargetUrl(api, requestUrl, env) {
  if (!Object.hasOwn(SOCIAL_API_PATH_MAP, api)) {
    return { targetUrl: null, rejected: [] };
  }

  const path = SOCIAL_API_PATH_MAP[api];
  if (!path) {
    return { targetUrl: null, rejected: [] };
  }

  const baseUrl = (env.SOCIAL_SERVICE_BASE_URL || DEFAULT_SOCIAL_SERVICE_BASE_URL).replace(/\/+$/, '');
  const targetUrl = new URL(baseUrl + path);
  const allowedKeys = ALLOWED_SOCIAL_PARAMS_BY_API[api] || [];
  const { params, rejected } = parseForwardableParams(requestUrl, allowedKeys);

  for (const [key, value] of params.entries()) {
    targetUrl.searchParams.set(key, value);
  }

  if (!targetUrl.searchParams.get('_type')) {
    targetUrl.searchParams.set('_type', 'json');
  }

  const keyParamName = env.DATA_API_KEY_PARAM || 'ServiceKey';
  if (env.DATA_API_KEY) {
    targetUrl.searchParams.set(keyParamName, env.DATA_API_KEY);
  }

  return { targetUrl, rejected };
}

function buildNationalWelfareUrl(api, requestUrl, env) {
  if (!Object.hasOwn(NATIONAL_WELFARE_APIS, api)) {
    return { targetUrl: null, rejected: [] };
  }

  const spec = NATIONAL_WELFARE_APIS[api];
  const targetUrl = new URL(NATIONAL_WELFARE_BASE_URL + spec.path);
  const { params, rejected } = parseForwardableParams(requestUrl, spec.allowed);

  for (const [key, value] of params.entries()) {
    targetUrl.searchParams.set(key, value);
  }

  targetUrl.searchParams.set('callTp', spec.callTp);
  if (api === 'welfareList' && !targetUrl.searchParams.get('srchKeyCode')) {
    targetUrl.searchParams.set('srchKeyCode', '003');
  }

  targetUrl.searchParams.set('serviceKey', env.DATA_API_KEY);
  return { targetUrl, rejected };
}

async function proxyToUpstream(targetUrl) {
  const upstream = await fetch(targetUrl.toString());
  const body = await upstream.text();
  return new Response(body, {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') || 'application/json; charset=utf-8'
    }
  });
}

async function handleSupportApi(request, env) {
  const requestUrl = new URL(request.url);

  if (request.method !== 'GET') {
    return jsonResponse({ error: '지원하지 않는 메서드입니다. GET만 허용됩니다.' }, 405);
  }

  if (!env.DATA_API_KEY) {
    return jsonResponse({ error: '서버 설정 오류: API 키가 설정되지 않았습니다.' }, 500);
  }

  const source = requestUrl.searchParams.get('source') || '';
  const api = requestUrl.searchParams.get('api') || '';

  try {
    if (source) {
      const { targetUrl, rejected } = buildLegacyTargetUrl(source, requestUrl, env);
      if (!targetUrl) {
        return jsonResponse({ error: '유효하지 않은 source 입니다. (national|local|youth)' }, 400);
      }

      if (rejected.length) {
        return jsonResponse({
          error: '허용되지 않은 요청 파라미터가 포함되어 있습니다.',
          rejected
        }, 400);
      }

      return await proxyToUpstream(targetUrl);
    }

    if (!api) {
      return jsonResponse({ error: 'api 또는 source 파라미터가 필요합니다.' }, 400);
    }

    if (Object.hasOwn(NATIONAL_WELFARE_APIS, api)) {
      const { targetUrl, rejected } = buildNationalWelfareUrl(api, requestUrl, env);
      if (!targetUrl) {
        return jsonResponse({ error: '유효하지 않은 api 입니다. (welfareList|welfareDetail)' }, 400);
      }

      if (rejected.length) {
        return jsonResponse({
          error: '허용되지 않은 요청 파라미터가 포함되어 있습니다.',
          rejected
        }, 400);
      }

      return await proxyToUpstream(targetUrl);
    }

    const { targetUrl, rejected } = buildSocialTargetUrl(api, requestUrl, env);
    if (!targetUrl) {
      return jsonResponse({ error: '유효하지 않은 api 입니다. (serviceType|sido|signgu|serviceList|providerList|qualityList|welfareList|welfareDetail)' }, 400);
    }

    if (rejected.length) {
      return jsonResponse({
        error: '허용되지 않은 요청 파라미터가 포함되어 있습니다.',
        rejected
      }, 400);
    }

    return await proxyToUpstream(targetUrl);
  } catch (error) {
    console.error('support proxy error:', error);
    return jsonResponse(
      { error: '프록시 요청 처리 중 오류가 발생했습니다.' },
      500
    );
  }
}

export default {
  async fetch(request, env) {
    const requestUrl = new URL(request.url);

    if (requestUrl.pathname === '/api/support') {
      return handleSupportApi(request, env);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('ASSETS binding not configured', { status: 500 });
  }
};
