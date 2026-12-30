import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react'

type AnimatedInViewProps = HTMLAttributes<HTMLDivElement> & { delay?: number }

export function AnimatedInView({ delay = 0, className = '', style, ...props }: AnimatedInViewProps) {
  const elementRef = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const element = elementRef.current
    if (!element) return
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motionPreference.matches || !('IntersectionObserver' in window)) {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.unobserve(entry.target)
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return <div ref={elementRef} className={`reveal ${visible ? 'reveal--visible' : ''} ${className}`} style={{ ...style, '--reveal-delay': `${delay}ms` } as CSSProperties} {...props} />
}
