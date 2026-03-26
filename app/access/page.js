"use client"
import { useState } from 'react'

export default function AccessPage() {
  const [code, setCode] = useState("")
  const SECRET = "fuwalab_alpha"

  const handleSubmit = (e) => {
    e.preventDefault()
    if (code === SECRET) {
      // 1. On crée le cookie
      document.cookie = "early_access_granted=true; path=/; max-age=" + 60 * 60 * 24 * 30
      
      // 2. LA SOLUTION : Au lieu de router.push, on force le navigateur 
      // à recharger l'URL racine. C'est ce qui "débloque" les images
      // et synchronise le Service Worker avec ton nouveau cookie.
      window.location.href = "/"
    } else {
      alert("Code invalide")
    }
  }

  return (
    <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#121212', color: 'white', fontFamily: 'sans-serif' }}>
      <form onSubmit={handleSubmit} style={{ textAlign: 'center', padding: '40px', border: '1px solid #333', borderRadius: '10px' }}>
        <h2>FuwALab - Early Access</h2>
        <p>Entrez votre code d'accès :</p>
        <input 
          type="password" 
          value={code} 
          onChange={(e) => setCode(e.target.value)}
          style={{ padding: '10px', borderRadius: '5px', border: 'none', width: '200px', marginBottom: '10px', color: 'black' }}
        />
        <br />
        <button type="submit" style={{ padding: '10px 20px', background: '#0070f3', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>
          Valider
        </button>
      </form>
    </div>
  )
}