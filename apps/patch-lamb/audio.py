"""Regenerate the three little lamb cues with Python 3 and NumPy, no samples needed."""
from pathlib import Path
import wave
import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parent / 'mac' / 'sounds'
TAU = 2 * np.pi


def smooth(x):
    x = np.clip(x, 0, 1)
    return x*x*(3-2*x)


def air(t, center, width, seed):
    rng = np.random.default_rng(seed)
    f = np.fft.rfftfreq(t.size, 1/RATE)
    noise = np.fft.rfft(rng.standard_normal(t.size))
    breath = np.fft.irfft(noise*np.exp(-0.5*((f-center)/width)**2), n=t.size)
    return breath / breath.std()


def voice(t, pitch, jaw, tremor):
    # A glottal source with moving vowel resonances, from a closed m to an open eh.
    phase = TAU*np.cumsum(pitch)/RATE
    y = np.zeros_like(t)
    for h in range(1, 23):
        f = pitch*h
        def band(center, width):
            return np.exp(-0.5*((f-center)/width)**2)
        gain = (0.25 + 0.72*band(340, 140)
                + 1.75*band(460+450*jaw, 175)
                + (0.3+1.25*jaw)*band(1420+390*jaw+32*tremor, 235)
                + 0.72*jaw*band(2870, 300))
        y += gain * np.sin(h*phase + 0.12*h**1.4) / h**0.94
    return y


def bleat(lift):
    t = np.arange(round(RATE*(0.74 if lift else 1.07)))/RATE
    x = t/t[-1]
    # Light, curious chirp when picked up, longer falling baa on a catch.
    peaks = [320, 395, 472, 462, 425, 365, 298] if lift else [280, 328, 392, 406, 362, 320, 239]
    base = np.interp(x, [0,.08,.24,.39,.71,.84,1], peaks)
    flutter = np.sin(TAU*(10.7*t - 1.95*t*t + .042*np.sin(TAU*4*t)))
    wavering = smooth((x-.12)/.18)
    pitch = base*(1 + .052*flutter*wavering + .008*np.sin(192*t) + .004*np.sin(449*t))
    jaw = smooth((x-.06)/.16)*smooth((1-x)/.29)*(.92 + .08*flutter)
    y = voice(t, pitch, jaw, flutter) + .038*air(t, 1620, 720, 5)
    env = smooth(x/.045)*smooth((1-x)/.21)*(.25+.75*smooth(x/.17))
    return y*env*(.79+wavering*(.205*flutter-.05*np.cos(2*TAU*3*t)))


def nuzzle():
    t = np.arange(round(1.05*RATE))/RATE
    hum = np.sin(TAU*6.8*t)
    pitch = np.interp(t,[0,.15,.39,.56,.69,1.05],[206,268,220,196,236,165])*(1+.018*hum)
    y = voice(t, pitch, .04, hum)
    # Two breath puffs, with a higher, airy end on the second one.
    puff = np.exp(-((t-.18)/.136)**2) + .8*np.exp(-((t-.677)/.185)**2)
    breath = .27*air(t, 1030, 457, 15) + .08*air(t, 2400, 560, 20)
    return (y*puff + breath*np.interp(t-.07,t,puff))*smooth(t/.08)*smooth((1.05-t)/.17)


def save(name, y, peak):
    y = y*peak/np.max(np.abs(y))
    data = np.rint(32767*y).astype('<i2')
    dst = OUT / (name+'.wav')
    with wave.open(str(dst), 'wb') as out:
        out.setparams((1,2,RATE,len(y),'NONE','not compressed'))
        out.writeframes(data.tobytes())
    with wave.open(str(dst), 'rb') as clip:
        assert clip.getnchannels() == 1 and clip.getframerate() == RATE
        z = np.frombuffer(clip.readframes(clip.getnframes()), '<i2')/32768
        assert len(z) > .6*RATE and abs(z).max() < .85 and z[0] == z[-1] == 0
        print(f'{name}: {len(z)/RATE:.2f}s, peak {20*np.log10(abs(z).max()):.2f} dBFS, RMS {10*np.log10(np.mean(z*z)):.2f} dBFS')


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True, parents=True)
    save('lift', bleat(True), .74)
    save('catch', bleat(False), .72)
    save('pet', nuzzle(), .41)
