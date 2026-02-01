export default {
	async fetch(request, env) {
	  const url = new URL(request.url);
  
	  // Handle API endpoints
	  if (url.pathname === '/api/feedback' && request.method === 'POST') {
		return await handleFeedbackSubmission(request, env);
	  }
  
	  if (url.pathname === '/api/feedbacks' && request.method === 'GET') {
		return await getFeedbacks(env);
	  }
  
	  if (url.pathname === '/api/summary' && request.method === 'GET') {
		return await getSummary(env);
	  }
  
	  // Serve the HTML page
	  return new Response(HTML_PAGE, {
		headers: { 'Content-Type': 'text/html' }
	  });
	}
  };
  
  async function handleFeedbackSubmission(request, env) {
	try {
	  const { text, source } = await request.json();
  
	  // Use Cloudflare AI for sentiment analysis
	  const sentiment = await analyzeSentiment(text, env);
  
	  // Store in D1 database
	  if (env.DB) {
		await env.DB.prepare(
		  'INSERT INTO feedbacks (text, source, sentiment, timestamp) VALUES (?, ?, ?, ?)'
		).bind(text, source, sentiment, Date.now()).run();
	  }
  
	  return new Response(JSON.stringify({ success: true, sentiment }), {
		headers: { 'Content-Type': 'application/json' }
	  });
	} catch (error) {
	  return new Response(JSON.stringify({ error: error.message }), {
		status: 500,
		headers: { 'Content-Type': 'application/json' }
	  });
	}
  }
  
  async function analyzeSentiment(text, env) {
	try {
	  if (env.AI) {
		const response = await env.AI.run('@cf/huggingface/distilbert-sst-2-int8', {
		  text: text
		});
  
		// Map the response to our labels
		const label = response[0]?.label?.toLowerCase() || 'neutral';
		if (label.includes('positive')) return 'positive';
		if (label.includes('negative')) return 'negative';
		return 'neutral';
	  }
	} catch (error) {
	  console.error('AI error:', error);
	}
  
	// Fallback: simple keyword-based sentiment
	const lowerText = text.toLowerCase();
	const positiveWords = ['good', 'great', 'excellent', 'love', 'amazing', 'awesome', 'fantastic'];
	const negativeWords = ['bad', 'terrible', 'hate', 'awful', 'poor', 'worst', 'horrible'];
  
	const positiveCount = positiveWords.filter(word => lowerText.includes(word)).length;
	const negativeCount = negativeWords.filter(word => lowerText.includes(word)).length;
  
	if (positiveCount > negativeCount) return 'positive';
	if (negativeCount > positiveCount) return 'negative';
	return 'neutral';
  }
  
  async function getFeedbacks(env) {
	try {
	  let feedbacks = [];
  
	  if (env.DB) {
		const result = await env.DB.prepare('SELECT * FROM feedbacks ORDER BY timestamp DESC').all();
		feedbacks = result.results || [];
	  }
  
	  return new Response(JSON.stringify(feedbacks), {
		headers: { 'Content-Type': 'application/json' }
	  });
	} catch (error) {
	  return new Response(JSON.stringify({ error: error.message }), {
		status: 500,
		headers: { 'Content-Type': 'application/json' }
	  });
	}
  }
  
  async function getSummary(env) {
	try {
	  let feedbacks = [];
  
	  if (env.DB) {
		const result = await env.DB.prepare('SELECT * FROM feedbacks').all();
		feedbacks = result.results || [];
	  }
  
	  const positive = feedbacks.filter(f => f.sentiment === 'positive').length;
	  const negative = feedbacks.filter(f => f.sentiment === 'negative').length;
	  const neutral = feedbacks.filter(f => f.sentiment === 'neutral').length;
	  const total = feedbacks.length;
  
	  let summary = '';
	  if (total === 0) {
		summary = 'No feedback received yet.';
	  } else {
		summary = `Total feedback: ${total}. Positive: ${positive} (${Math.round(positive/total*100)}%), Neutral: ${neutral} (${Math.round(neutral/total*100)}%), Negative: ${negative} (${Math.round(negative/total*100)}%). `;
  
		if (positive > negative && positive > neutral) {
		  summary += 'Overall sentiment is predominantly positive! Users are generally satisfied.';
		} else if (negative > positive) {
		  summary += 'Overall sentiment is concerning with more negative feedback. Immediate attention needed.';
		} else {
		  summary += 'Sentiment is mixed with room for improvement.';
		}
	  }
  
	  return new Response(JSON.stringify({ summary }), {
		headers: { 'Content-Type': 'application/json' }
	  });
	} catch (error) {
	  return new Response(JSON.stringify({ error: error.message }), {
		status: 500,
		headers: { 'Content-Type': 'application/json' }
	  });
	}
  }
  
  const HTML_PAGE = `<!DOCTYPE html>
  <html lang="en">
  <head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Pulse Point</title>
	<style>
	  * {
		margin: 0;
		padding: 0;
		box-sizing: border-box;
	  }
  
	  body {
		font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
		background: linear-gradient(135deg, #FF6B35 0%, #F7931E 50%, #FDB750 100%);
		min-height: 100vh;
		padding: 20px;
	  }
  
	  .container {
		max-width: 1200px;
		margin: 0 auto;
	  }
  
	  .header {
		text-align: center;
		color: white;
		margin-bottom: 40px;
		text-shadow: 2px 2px 4px rgba(0,0,0,0.2);
	  }
  
	  .header h1 {
		font-size: 3em;
		margin-bottom: 10px;
		font-weight: 700;
	  }
  
	  .header p {
		font-size: 1.2em;
		opacity: 0.95;
	  }
  
	  .card {
		background: white;
		border-radius: 20px;
		padding: 30px;
		box-shadow: 0 20px 60px rgba(0,0,0,0.3);
		margin-bottom: 30px;
	  }
  
	  .form-group {
		margin-bottom: 20px;
	  }
  
	  label {
		display: block;
		font-weight: 600;
		color: #333;
		margin-bottom: 8px;
		font-size: 1.1em;
	  }
  
	  textarea {
		width: 100%;
		padding: 15px;
		border: 2px solid #FFB84D;
		border-radius: 10px;
		font-size: 1em;
		font-family: inherit;
		resize: vertical;
		min-height: 120px;
		transition: border-color 0.3s;
	  }
  
	  textarea:focus {
		outline: none;
		border-color: #FF6B35;
	  }
  
	  select {
		width: 100%;
		padding: 15px;
		border: 2px solid #FFB84D;
		border-radius: 10px;
		font-size: 1em;
		font-family: inherit;
		background: white;
		cursor: pointer;
		transition: border-color 0.3s;
	  }
  
	  select:focus {
		outline: none;
		border-color: #FF6B35;
	  }
  
	  .submit-btn {
		background: linear-gradient(135deg, #FF6B35, #F7931E);
		color: white;
		border: none;
		padding: 15px 40px;
		font-size: 1.1em;
		font-weight: 600;
		border-radius: 10px;
		cursor: pointer;
		transition: transform 0.2s, box-shadow 0.2s;
		width: 100%;
	  }
  
	  .submit-btn:hover {
		transform: translateY(-2px);
		box-shadow: 0 10px 25px rgba(255, 107, 53, 0.4);
	  }
  
	  .submit-btn:active {
		transform: translateY(0);
	  }
  
	  .summary-box {
		background: linear-gradient(135deg, #FFF3E6, #FFE8CC);
		border-left: 5px solid #FF6B35;
		padding: 20px;
		border-radius: 10px;
		margin-top: 20px;
	  }
  
	  .summary-box h3 {
		color: #FF6B35;
		margin-bottom: 10px;
	  }
  
	  .summary-box p {
		color: #333;
		line-height: 1.6;
	  }
  
	  .feedback-list {
		margin-top: 20px;
	  }
  
	  .feedback-item {
		background: #F9F9F9;
		border-left: 4px solid #ccc;
		padding: 15px;
		margin-bottom: 15px;
		border-radius: 8px;
		transition: transform 0.2s;
	  }
  
	  .feedback-item:hover {
		transform: translateX(5px);
	  }
  
	  .feedback-item.positive {
		border-left-color: #4CAF50;
		background: #F1F8F4;
	  }
  
	  .feedback-item.negative {
		border-left-color: #F44336;
		background: #FFF1F0;
	  }
  
	  .feedback-item.neutral {
		border-left-color: #FFC107;
		background: #FFFEF0;
	  }
  
	  .feedback-header {
		display: flex;
		justify-content: space-between;
		margin-bottom: 10px;
		font-size: 0.9em;
		color: #666;
	  }
  
	  .sentiment-badge {
		display: inline-block;
		padding: 4px 12px;
		border-radius: 20px;
		font-weight: 600;
		font-size: 0.85em;
		text-transform: uppercase;
	  }
  
	  .sentiment-badge.positive {
		background: #4CAF50;
		color: white;
	  }
  
	  .sentiment-badge.negative {
		background: #F44336;
		color: white;
	  }
  
	  .sentiment-badge.neutral {
		background: #FFC107;
		color: #333;
	  }
  
	  .feedback-text {
		color: #333;
		line-height: 1.5;
	  }
  
	  .loading {
		display: none;
		text-align: center;
		color: #FF6B35;
		margin: 10px 0;
	  }
  
	  .section-title {
		color: #FF6B35;
		font-size: 1.8em;
		margin-bottom: 20px;
		font-weight: 700;
	  }
	</style>
  </head>
  <body>
	<div class="container">
	  <div class="header">
	   <h1>🔥 Pulse Point</h1>
		<p>AI-Powered Sentiment Analysis Platform</p>
	  </div>
  
	  <div class="card">
		<h2 class="section-title">Submit Feedback</h2>
		<form id="feedbackForm">
		  <div class="form-group">
			<label for="feedbackText">Feedback</label>
			<textarea id="feedbackText" placeholder="Enter your feedback here..." required></textarea>
		  </div>
  
		  <div class="form-group">
			<label for="feedbackSource">Source</label>
			<select id="feedbackSource" required>
			  <option value="">Select source...</option>
			  <option value="twitter">Twitter</option>
			  <option value="discord">Discord</option>
			  <option value="email">Email</option>
			  <option value="website">Website</option>
			  <option value="support">Support Ticket</option>
			  <option value="survey">Survey</option>
			</select>
		  </div>
  
		  <button type="submit" class="submit-btn">Analyze Sentiment</button>
		  <div class="loading" id="loading">⏳ Analyzing...</div>
		</form>
  
		<div id="summaryContainer"></div>
	  </div>
  
	  <div class="card">
		<h2 class="section-title">All Feedback</h2>
		<div id="feedbackList" class="feedback-list">
		  <p style="color: #999;">No feedback yet. Submit your first feedback above!</p>
		</div>
	  </div>
	</div>
  
	<script>
	  const form = document.getElementById('feedbackForm');
	  const loading = document.getElementById('loading');
	  const feedbackList = document.getElementById('feedbackList');
	  const summaryContainer = document.getElementById('summaryContainer');
  
	  // Load feedbacks on page load
	  loadFeedbacks();
	  loadSummary();
  
	  form.addEventListener('submit', async (e) => {
		e.preventDefault();
  
		const text = document.getElementById('feedbackText').value;
		const source = document.getElementById('feedbackSource').value;
  
		loading.style.display = 'block';
  
		try {
		  const response = await fetch('/api/feedback', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ text, source })
		  });
  
		  const result = await response.json();
  
		  if (result.success) {
			form.reset();
			loadFeedbacks();
			loadSummary();
		  }
		} catch (error) {
		  alert('Error submitting feedback: ' + error.message);
		} finally {
		  loading.style.display = 'none';
		}
	  });
  
	  async function loadFeedbacks() {
		try {
		  const response = await fetch('/api/feedbacks');
		  const feedbacks = await response.json();
  
		  if (feedbacks.length === 0) {
			feedbackList.innerHTML = '<p style="color: #999;">No feedback yet. Submit your first feedback above!</p>';
			return;
		  }
  
		  feedbackList.innerHTML = feedbacks.map(f => {
			const date = new Date(f.timestamp).toLocaleString();
			return \`
			  <div class="feedback-item \${f.sentiment}">
				<div class="feedback-header">
				  <span><strong>Source:</strong> \${f.source}</span>
				  <span>\${date}</span>
				</div>
				<div class="feedback-text">\${f.text}</div>
				<div style="margin-top: 10px;">
				  <span class="sentiment-badge \${f.sentiment}">\${f.sentiment}</span>
				</div>
			  </div>
			\`;
		  }).join('');
		} catch (error) {
		  console.error('Error loading feedbacks:', error);
		}
	  }
  
	  async function loadSummary() {
		try {
		  const response = await fetch('/api/summary');
		  const { summary } = await response.json();
  
		  summaryContainer.innerHTML = \`
			<div class="summary-box">
			  <h3>📊 AI-Generated Summary</h3>
			  <p>\${summary}</p>
			</div>
		  \`;
		} catch (error) {
		  console.error('Error loading summary:', error);
		}
	  }
	</script>
  </body>
  </html>`;
