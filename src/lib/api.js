const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

function getUserId() {
  try {
    const u = JSON.parse(localStorage.getItem('deployxUser'));
    return u?.id || '';
  } catch {
    return '';
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': getUserId(),
      ...options.headers,
    },
    credentials: 'include',
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }

  return data;
}

export const authApi = {
  signup: (body) => request('/auth/signup', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  requestPasswordOtp: (body) => request('/auth/request-password-otp', { method: 'POST', body }),
  changePassword: (body) => request('/auth/change-password', { method: 'POST', body }),
  me: () => request('/auth/me'),
};

export const pipelineApi = {
  deploy: (body) => request('/pipeline/deploy', { method: 'POST', body }),
  getDeployments: () => request('/pipeline/deployments'),
  // Returns an EventSource for streaming logs
  streamLogs: (deploymentId) => new EventSource(`${API_BASE}/pipeline/logs/${deploymentId}`),
};

// Legacy - kept for compatibility
export const deploymentsApi = {
  list: (ownerId) => request(`/deployments?ownerId=${encodeURIComponent(ownerId)}`),
  create: (body) => request('/deployments', { method: 'POST', body }),
};
