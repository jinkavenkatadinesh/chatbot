# ==========================================================================
# AETHER AI — STREAMLIT COMMUNITY CLOUD WRAPPER ENTRYPOINT
# ==========================================================================
import streamlit as st
import streamlit.components.v1 as components
import os

# Configure page viewport and metadata
st.set_page_config(
    page_title="Aether AI Developer Client",
    page_icon="✨",
    layout="wide",
    initial_sidebar_state="collapsed"
)

# Style overrides to make the embedded app full viewport
st.markdown("""
    <style>
        #MainMenu {visibility: hidden;}
        footer {visibility: hidden;}
        header {visibility: hidden;}
        .block-container {
            padding: 0rem !important;
            max-width: 100% !important;
        }
        iframe {
            border: none !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100vw !important;
            height: 96vh !important;
        }
    </style>
""", unsafe_allow_html=True)

def load_embedded_app():
    html_file = "index.html"
    css_file = "style.css"
    js_file = "app.js"
    
    if not os.path.exists(html_file):
        st.error("HTML Entrypoint file (index.html) not found in the workspace directory.")
        return None
        
    with open(html_file, "r", encoding="utf-8") as f:
        html = f.read()
        
    css = ""
    if os.path.exists(css_file):
        with open(css_file, "r", encoding="utf-8") as f:
            css = f.read()
            
    js = ""
    if os.path.exists(js_file):
        with open(js_file, "r", encoding="utf-8") as f:
            js = f.read()
            
    # Embed style and app scripts directly into the HTML to ensure clean loading on streamlit
    embedded_html = html.replace(
        '<link rel="stylesheet" href="style.css">',
        f'<style>{css}</style>'
    ).replace(
        '<script src="app.js"></script>',
        f'<script>{js}</script>'
    )
    
    return embedded_html

# Load and render inside streamlit iframe
embedded_code = load_embedded_app()
if embedded_code:
    components.html(embedded_code, height=900, scrolling=True)
