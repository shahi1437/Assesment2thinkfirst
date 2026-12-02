const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api';

async function request(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || 'Request failed. Please try again.');
  }
  return body.data;
}

export function getFoodPosts(status = 'available') {
  return request(`/food-posts?status=${encodeURIComponent(status)}`);
}

export function createFoodPost(post) {
  return request('/food-posts', {
    method: 'POST',
    body: JSON.stringify(post)
  });
}

export function markFoodPostCollected(id) {
  return request(`/food-posts/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'collected' })
  });
}
