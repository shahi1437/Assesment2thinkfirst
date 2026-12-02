import { useCallback, useEffect, useMemo, useState } from 'react';
import { createFoodPost, getFoodPosts, markFoodPostCollected } from './api.js';

function localDateTime(hoursFromNow) {
  const date = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function initialForm() {
  const saved = JSON.parse(localStorage.getItem('restaurantProfile') || '{}');
  return {
    restaurantName: saved.restaurantName || '',
    address: saved.address || saved.pickupLocation || '',
    contact: saved.contact || '',
    foodName: '',
    description: '',
    quantity: '',
    quantityUnit: 'servings',
    pickupDeadline: localDateTime(2),
    freshnessDeadline: localDateTime(4),
    pickupInstructions: ''
  };
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
}

function FoodCard({ post, onCollected, busy }) {
  return (
    <article className="food-card">
      <div className="food-card-top">
        <div>
          <p className="restaurant-name">{post.restaurantName}</p>
          <h3>{post.foodName}</h3>
        </div>
        <span className={`status status-${post.status}`}>{post.status}</span>
      </div>
      {post.description && <p className="description">{post.description}</p>}
      <p className="quantity">{Number(post.quantity)} {post.quantityUnit}</p>
      <dl className="post-details">
        <div>
          <dt>Pickup by</dt>
          <dd>{formatDate(post.pickupDeadline)}</dd>
        </div>
        <div>
          <dt>Fresh until</dt>
          <dd>{formatDate(post.freshnessDeadline)}</dd>
        </div>
        <div>
          <dt>Pickup address</dt>
          <dd>{post.address}</dd>
        </div>
      </dl>
      {post.pickupInstructions && (
        <p className="instructions">{post.pickupInstructions}</p>
      )}
      {post.status === 'available' && (
        <button
          className="button button-secondary collect-button"
          disabled={busy}
          onClick={() => onCollected(post.id)}
          type="button"
        >
          {busy ? 'Updating…' : 'Mark as collected'}
        </button>
      )}
    </article>
  );
}

export default function App() {
  const [form, setForm] = useState(initialForm);
  const [posts, setPosts] = useState([]);
  const [filter, setFilter] = useState('available');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyPost, setBusyPost] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadPosts = useCallback(async () => {
    try {
      const result = await getFoodPosts('all');
      setPosts(result);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPosts();
    const timer = window.setInterval(loadPosts, 30_000);
    return () => window.clearInterval(timer);
  }, [loadPosts]);

  const visiblePosts = useMemo(
    () => filter === 'all' ? posts : posts.filter((post) => post.status === filter),
    [filter, posts]
  );
  const availableCount = posts.filter((post) => post.status === 'available').length;

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submitPost(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await createFoodPost({
        ...form,
        quantity: Number(form.quantity),
        pickupDeadline: new Date(form.pickupDeadline).toISOString(),
        freshnessDeadline: new Date(form.freshnessDeadline).toISOString()
      });
      localStorage.setItem('restaurantProfile', JSON.stringify({
        restaurantName: form.restaurantName.trim(),
        address: form.address.trim(),
        contact: form.contact.trim()
      }));
      setForm((current) => ({
        ...current,
        foodName: '',
        description: '',
        quantity: '',
        pickupInstructions: ''
      }));
      setFilter('available');
      setNotice('Your food post is live.');
      await loadPosts();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function collectPost(id) {
    setBusyPost(id);
    setError('');
    try {
      await markFoodPostCollected(id);
      setNotice('Collection status updated.');
      await loadPosts();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyPost(null);
    }
  }

  return (
    <main>
      <header className="hero">
        <div className="hero-inner">
          <p className="eyebrow">Good food should not go to waste</p>
          <h1>Share what&apos;s fresh.</h1>
          <p className="hero-copy">
            Post surplus food in under a minute. Pickup details and live status
            keep collection simple, without phone calls.
          </p>
          <a className="button button-light" href="#post-food">Post surplus food</a>
        </div>
        <div className="hero-count" aria-label={`${availableCount} available food posts`}>
          <strong>{availableCount}</strong>
          <span>available now</span>
        </div>
      </header>

      <div className="page-content">
        {(error || notice) && (
          <div className={error ? 'message message-error' : 'message message-success'} role="status">
            {error || notice}
            <button type="button" aria-label="Dismiss message" onClick={() => {
              setError('');
              setNotice('');
            }}>×</button>
          </div>
        )}

        <section className="board-section" aria-labelledby="board-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">The food board</p>
              <h2 id="board-title">Food available for pickup</h2>
            </div>
            <label className="filter-label">
              <span className="visually-hidden">Filter food posts</span>
              <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                <option value="available">Available</option>
                <option value="collected">Collected</option>
                <option value="expired">Expired</option>
                <option value="all">All posts</option>
              </select>
            </label>
          </div>
          {loading ? (
            <p className="empty-state">Loading food posts…</p>
          ) : visiblePosts.length === 0 ? (
            <p className="empty-state">No {filter === 'all' ? '' : `${filter} `}food posts right now.</p>
          ) : (
            <div className="food-grid">
              {visiblePosts.map((post) => (
                <FoodCard
                  key={post.id}
                  post={post}
                  onCollected={collectPost}
                  busy={busyPost === post.id}
                />
              ))}
            </div>
          )}
        </section>

        <section className="form-section" id="post-food" aria-labelledby="form-title">
          <div className="form-intro">
            <p className="eyebrow">For restaurant owners</p>
            <h2 id="form-title">Post surplus food</h2>
            <p>Share the essentials and we&apos;ll make it easy to find and collect.</p>
            <p className="time-note"><span aria-hidden="true">◷</span> Takes less than a minute</p>
          </div>
          <form className="food-form" onSubmit={submitPost}>
            <div className="form-row">
              <label>
                Restaurant name
                <input
                  autoComplete="organization"
                  maxLength="120"
                  name="restaurantName"
                  onChange={updateField}
                  required
                  value={form.restaurantName}
                />
              </label>
              <label>
                Restaurant address
                <input
                  autoComplete="street-address"
                  maxLength="255"
                  name="address"
                  onChange={updateField}
                  required
                  value={form.address}
                />
              </label>
            </div>
            <label>
              Online contact <span className="optional">(optional; no phone call required)</span>
              <input
                autoComplete="email"
                maxLength="255"
                name="contact"
                onChange={updateField}
                placeholder="Email or another online contact"
                value={form.contact}
              />
            </label>
            <div className="form-row">
              <label>
                Food name
                <input
                  maxLength="160"
                  name="foodName"
                  onChange={updateField}
                  placeholder="e.g. Vegetable curry"
                  required
                  value={form.foodName}
                />
              </label>
              <div className="quantity-fields">
                <label>
                  Quantity
                  <input
                    min="0.01"
                    name="quantity"
                    onChange={updateField}
                    required
                    step="0.01"
                    type="number"
                    value={form.quantity}
                  />
                </label>
                <label>
                  Unit
                  <select name="quantityUnit" onChange={updateField} value={form.quantityUnit}>
                    <option value="servings">servings</option>
                    <option value="kg">kg</option>
                    <option value="boxes">boxes</option>
                    <option value="items">items</option>
                  </select>
                </label>
              </div>
            </div>
            <label>
              Description <span className="optional">(optional)</span>
              <input
                maxLength="2000"
                name="description"
                onChange={updateField}
                placeholder="Add helpful details about the food"
                value={form.description}
              />
            </label>
            <div className="form-row">
              <label>
                Pickup deadline
                <input
                  name="pickupDeadline"
                  onChange={updateField}
                  required
                  type="datetime-local"
                  value={form.pickupDeadline}
                />
              </label>
              <label>
                Freshness deadline
                <input
                  name="freshnessDeadline"
                  onChange={updateField}
                  required
                  type="datetime-local"
                  value={form.freshnessDeadline}
                />
              </label>
            </div>
            <label>
              Pickup instructions <span className="optional">(optional)</span>
              <input
                maxLength="500"
                name="pickupInstructions"
                onChange={updateField}
                placeholder="e.g. Ask for the sealed collection bag at the front counter"
                value={form.pickupInstructions}
              />
            </label>
            <button className="button button-primary submit-button" disabled={saving} type="submit">
              {saving ? 'Posting…' : 'Post food'}
            </button>
          </form>
        </section>
      </div>
      <footer>Good food, shared with care.</footer>
    </main>
  );
}
