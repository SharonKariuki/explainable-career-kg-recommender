import { useEffect, useRef, useState } from 'react'

import { googleLogin, login, register, requestPasswordReset, resetPassword } from '../api.js'
import { LogoTile } from '../components.jsx'
import { Icon } from '../icons.jsx'
import { navigate } from '../router.js'

// Google sign-in shows only when frontend/.env sets VITE_GOOGLE_CLIENT_ID.
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

let googleScript = null

// Google Identity Services, loaded once and only on the sign-in screen.
function loadGoogle() {
  googleScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => resolve(window.google)
    script.onerror = () => {
      googleScript = null
      reject(new Error('Could not reach Google. Check your connection and try again.'))
    }
    document.head.append(script)
  })
  return googleScript
}

// Google draws its own button; it hands back an ID token for the API to check.
function GoogleButton({ text, onCredential, onError }) {
  const slot = useRef(null)
  const latest = useRef({ onCredential, onError })
  useEffect(() => {
    latest.current = { onCredential, onError }
  })

  useEffect(() => {
    let cancelled = false
    loadGoogle()
      .then((google) => {
        if (cancelled || !slot.current) return
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => latest.current.onCredential(response.credential),
        })
        google.accounts.id.renderButton(slot.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text,
          width: Math.min(400, slot.current.offsetWidth),
        })
      })
      .catch((err) => !cancelled && latest.current.onError(err.message))
    return () => {
      cancelled = true
    }
  }, [text])

  return <div ref={slot} className="google-btn" />
}

function AuthCard({ title, subtitle, children }) {
  return (
    <div className="auth-panel">
      <div className="auth-brand">
        <LogoTile size={48} />
        <span>AjiraGuide</span>
      </div>
      <section className="card auth-card">
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>
        {children}
      </section>
    </div>
  )
}

function FormError({ text }) {
  return text ? <p className="state error" role="alert"><Icon name="alert" />{text}</p> : null
}

function BackToSignIn() {
  return (
    <p className="muted small auth-switch">
      <button type="button" className="link" onClick={() => navigate('/signin')}>Back to sign in</button>
    </p>
  )
}

// #/forgot-password: asks for the username or email and says a link is on its way.
function ForgotPassword() {
  const [loginName, setLoginName] = useState('')
  const [sent, setSent] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      setSent((await requestPasswordReset(loginName.trim())).detail)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <AuthCard title="Check your email" subtitle={sent}>
        <p className="muted small">
          The link works for one hour. If nothing arrives in a few minutes, check your spam folder, or make sure
          the email is the one saved on your account.
        </p>
        <BackToSignIn />
      </AuthCard>
    )
  }
  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter your username or the email on your account, and we will email you a link to choose a new password."
    >
      <form onSubmit={submit} className="stack">
        <label>
          Username or email
          <input
            className="field"
            value={loginName}
            onChange={(e) => { setLoginName(e.target.value); setError(null) }}
            autoComplete="username"
            required
          />
        </label>
        <FormError text={error} />
        <button type="submit" className="btn primary block" disabled={busy}>
          {busy ? 'Please wait…' : 'Email me a link'}
        </button>
      </form>
      <BackToSignIn />
    </AuthCard>
  )
}

// #/reset-password/<uid>/<token>: the link from the email; a new password signs the user in.
function ResetPassword({ uid, token, onSignedIn }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onSignedIn(await resetPassword(uid, token, password), false)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <AuthCard title="Choose a new password" subtitle="Use at least 8 characters, and not one you use elsewhere.">
      <form onSubmit={submit} className="stack">
        <label>
          New password
          <input
            className="field"
            type="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(null) }}
            autoComplete="new-password"
            required
          />
        </label>
        <FormError text={error} />
        <button type="submit" className="btn primary block" disabled={busy}>
          {busy ? 'Please wait…' : 'Save password and sign in'}
        </button>
      </form>
      {error && (
        <p className="muted small auth-switch">
          <button type="button" className="link" onClick={() => navigate('/forgot-password')}>Ask for a new link</button>
        </p>
      )}
      <BackToSignIn />
    </AuthCard>
  )
}

// mode: 'login', 'register', 'forgot' or 'reset', from the address (#/signin, #/signup,
// #/forgot-password, #/reset-password/<uid>/<token>; resetLink holds the last one's uid and token).
// onSignedIn(account, isNew): isNew is true for an account made with the form just now.
export default function AuthScreen({ mode = 'login', resetLink = null, onSignedIn, notice = null }) {
  if (mode === 'forgot') return <ForgotPassword />
  if (mode === 'reset') return <ResetPassword uid={resetLink?.uid} token={resetLink?.token} onSignedIn={onSignedIn} />
  return <SignInOrRegister mode={mode} onSignedIn={onSignedIn} notice={notice} />
}

function SignInOrRegister({ mode, onSignedIn, notice }) {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  // An error belongs to the form it happened on; switching forms hides it.
  const [failure, setFailure] = useState(null)
  const [busy, setBusy] = useState(false)

  const isRegister = mode === 'register'
  const error = failure?.mode === mode ? failure.text : null
  const setError = (text) => setFailure(text && { mode, text })

  // Editing a field clears the last error, which may no longer apply.
  const edit = (setter) => (event) => {
    setter(event.target.value)
    setError(null)
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const user = isRegister ? await register(username, password, email, name.trim()) : await login(username, password)
      onSignedIn(user, isRegister)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function signInWithGoogle(credential) {
    setBusy(true)
    setError(null)
    try {
      onSignedIn(await googleLogin(credential), false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function switchMode() {
    navigate(isRegister ? '/signin' : '/signup')
  }

  return (
    <div className="auth-panel">
      <div className="auth-brand">
        <LogoTile size={48} />
        <span>AjiraGuide</span>
      </div>
      <section className="card auth-card">
        <h1>{isRegister ? 'Create your account' : 'Sign in'}</h1>
        <p className="subtitle">
          AjiraGuide suggests tech careers from the skills you already have, and explains why.
        </p>
        {notice && !error && <p className="state" role="status"><Icon name="alert" />{notice}</p>}
        <form onSubmit={submit} className="stack">
          <label>
            Username
            <input className="field" value={username} onChange={edit(setUsername)} autoComplete="username" required />
          </label>
          {isRegister && (
            <label>
              <span>Full name <span className="muted">(optional)</span></span>
              <input className="field" value={name} onChange={edit(setName)} autoComplete="name" maxLength={150} />
            </label>
          )}
          {isRegister && (
            <label>
              <span>Email <span className="muted">(optional)</span></span>
              <input className="field" type="email" value={email} onChange={edit(setEmail)} autoComplete="email" />
            </label>
          )}
          <label>
            Password
            <input
              className="field"
              type="password"
              value={password}
              onChange={edit(setPassword)}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              required
            />
          </label>
          {!isRegister && (
            <p className="small auth-forgot">
              <a href="#/forgot-password">Forgot password?</a>
            </p>
          )}
          {error && (
            <p className="state error" role="alert">
              <Icon name="alert" />
              {error}
            </p>
          )}
          <button type="submit" className="btn primary block" disabled={busy}>
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
        {GOOGLE_CLIENT_ID && (
          <>
            <p className="auth-divider muted small">or</p>
            <GoogleButton
              text={isRegister ? 'signup_with' : 'signin_with'}
              onCredential={signInWithGoogle}
              onError={setError}
            />
          </>
        )}
        <p className="muted small auth-switch">
          {isRegister ? 'Already have an account?' : 'New here?'}{' '}
          <button type="button" className="link" onClick={switchMode}>
            {isRegister ? 'Sign in' : 'Create an account'}
          </button>
        </p>
        <p className="muted small auth-switch">
          <a href="/help.html">How AjiraGuide works</a> · <a href="/privacy.html">Privacy</a>
        </p>
      </section>
    </div>
  )
}
