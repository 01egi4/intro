# Olegs Celinskis - Developer Portfolio Website

A modern, responsive static website for showcasing your developer portfolio, built for GitHub Pages.

## Features

- ✨ Responsive design (mobile, tablet, desktop)
- 🚀 Fast-loading static HTML/CSS/JS
- 🎨 Modern gradient design with smooth animations
- 📱 Mobile-first approach
- ♿ Accessible and semantic HTML
- 🔍 SEO-friendly
- 📦 No dependencies or build tools needed

## Structure

```
├── index.html       # Main HTML file
├── styles.css       # All styling
├── script.js        # Interactive features
└── README.md        # This file
```

## Customization Guide

### 1. Update Personal Information

Edit `index.html`:

- **Name & Title**: Update in the Hero section
  ```html
  <h1>Oleg Scelinskis</h1>
  <p class="hero-subtitle">Full Stack Developer | Software Engineer</p>
  ```

- **About Section**: Replace placeholder text with your actual bio
  
- **Links**: Update GitHub, LinkedIn, Email, and Twitter links:
  ```html
  <a href="https://github.com/yourname" target="_blank">GitHub</a>
  <a href="mailto:your-email@example.com">Email</a>
  ```

### 2. Add Your Projects

In the Projects section, update each project card:

```html
<div class="project-card">
    <div class="project-header">
        <h3>Your Project Name</h3>
        <div class="project-links">
            <a href="https://your-project-url.com" target="_blank">Live</a>
            <a href="https://github.com/yourname/project" target="_blank">Code</a>
        </div>
    </div>
    <p>Your project description here.</p>
    <div class="project-tags">
        <span class="tag">Technology1</span>
        <span class="tag">Technology2</span>
    </div>
</div>
```

### 3. Update Your Skills

Modify the Skills section to reflect your technical expertise. Update the skill categories and items.

### 4. Customize Colors

Edit `styles.css` and modify the CSS variables at the top:

```css
:root {
    --primary-color: #2563eb;      /* Change this to your preferred color */
    --secondary-color: #1e40af;
    /* ... other colors ... */
}
```

## Deployment to GitHub Pages

### Option 1: Using GitHub Web Interface

1. Create a new repository named `username.github.io` (replace `username` with your GitHub username)
2. Upload `index.html`, `styles.css`, and `script.js` to the repository
3. Your site will be live at `https://username.github.io`

### Option 2: Using Git Command Line

```bash
# Navigate to your project directory
cd ~/repos/intro

# Initialize git repository
git init

# Add all files
git add .

# Create initial commit
git commit -m "Initial commit: portfolio website"

# Add remote (replace USERNAME with your GitHub username)
git remote add origin https://github.com/USERNAME/username.github.io.git

# Push to GitHub
git branch -M main
git push -u origin main
```

### Option 3: Using GitHub Desktop

1. Create a new repository named `username.github.io`
2. Clone it locally
3. Copy the files into the repository folder
4. Commit and push through GitHub Desktop

## Custom Domain

If you want to use a custom domain:

1. Create a `CNAME` file in the root with your domain name
2. Update your domain's DNS settings to point to GitHub Pages
3. See [GitHub's documentation](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site) for detailed instructions

## Local Testing

Simply open `index.html` in your browser to preview locally, or use a local server:

```bash
# Using Python 3
python3 -m http.server 8000

# Using Node.js (if you have http-server installed)
npx http-server
```

Then visit `http://localhost:8000` in your browser.

## SEO Optimization

- Update the `<title>` tag in `index.html`
- Update the `<meta name="description">` tag
- Add more meta tags as needed

## Browser Support

Works on all modern browsers:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile browsers

## Tips

- Keep descriptions concise and impactful
- Use high-quality project previews
- Link to live demos when possible
- Regularly update your projects section
- Consider adding a blog section if needed

## License

Feel free to use this template for your portfolio. No license required.

## Questions?

For more information about GitHub Pages, visit: https://pages.github.com
