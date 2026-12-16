import GiftImage from '../Components/GiftImage';
import React, { useState, useEffect, useRef } from 'react';
import { Button, Box, Typography } from '@mui/material';
import { motion, useAnimation } from 'framer-motion';
import confetti from 'canvas-confetti';

function GiftSpinner({ presents, goToGift }) {
    const itemHeight = 260;
    const [isSpinning, setIsSpinning] = useState(false);
    const [selectedGift, setSelectedGift] = useState(null);
    const [reelItems, setReelItems] = useState([]);
    const [isBlurry, setIsBlurry] = useState(false);

    const spinTimer = useRef(null);
    const [dingSound] = useState(() => new Audio('/bell.mp3'));
    const [drumRoll] = useState(() => new Audio('/drum-roll.mp3'));
    useEffect(() => {
        dingSound.volume = drumRoll.volume = 0.25;
        drumRoll.loop = true;
        return () => {
            clearTimeout(spinTimer.current);
            dingSound.pause();
            drumRoll.pause();
        };
    }, [dingSound, drumRoll]);

    const controls = useAnimation();

    useEffect(() => {
        if (!presents.length) return;

        const initialIndex = Math.floor(Math.random() * presents.length);
        const randomGift = presents[initialIndex];

        const padded = [null, randomGift, null];
        setSelectedGift(null);
        setReelItems(padded);
        controls.set({ y: -itemHeight });
    }, [presents, controls]);

    const spin = async () => {
        if (isSpinning || presents.length === 0) return;

        setIsSpinning(true);
        setSelectedGift(null);

        const itemHeight = 260;
        const selectedIndex = Math.floor(Math.random() * presents.length);
        const totalItems = 36;
        const start = selectedIndex + presents.length - (totalItems % presents.length);
        const paddedItems = [
            null,
            ...Array.from({ length: totalItems + 1 }, (_, i) => presents[(start + i) % presents.length]),
            null
        ];

        // Reset scroll position to top before animating
        controls.set({ y: 0 });
        setReelItems(paddedItems);
        setIsBlurry(true);

        spinTimer.current = setTimeout(async () => {
            const finalY = -itemHeight * (totalItems + 1);

            drumRoll.currentTime = 0;
            drumRoll.play().catch(() => {});

            const halfwayY = finalY * 0.75;

            await controls.start({
                y: halfwayY,
                transition: {
                    duration: 2.3,
                    ease: 'linear',
                },
            });

            await controls.start({
                y: finalY,
                transition: {
                    duration: 1.4,
                    ease: [0.15, 0.6, 0.35, 1], // ease-out
                },
            });

            drumRoll.pause();

            const winner = paddedItems[totalItems + 1];
            setSelectedGift(winner);
            setIsSpinning(false);
            setIsBlurry(false);
            dingSound.play().catch(() => {});
            confetti({ particleCount: 100, spread: 70 });
        }, 50); // short delay
    };


    const handleGoToPresent = (gift) => {
        if (!gift) return;

        if (typeof goToGift === 'function') {
            goToGift(gift);
        }
    };


    return (
        <Box sx={{ textAlign: 'center', my: 4 }}>
            <Typography variant="h5" fontWeight="bold" gutterBottom>
                🎰 Still unsure about what to pick? Spin the Gift Wheel 😉
            </Typography>

            <Box
                sx={{
                    width: 220,
                    height: itemHeight,
                    overflow: 'hidden',
                    border: '5px solid var(--field-border)',
                    borderRadius: '12px',
                    backgroundColor: 'var(--badge-background)',
                    margin: '0 auto',
                    position: 'relative',
                }}
            >
                <motion.div animate={controls} initial={{ y: 0 }}>
                    {reelItems.map((gift, i) => (
                        <Box
                            key={i}
                            sx={{
                                height: itemHeight,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            {gift && !gift.image_url ? gift.name : gift ? (
                                <GiftImage
                                    src={gift.image_url}
                                    alt={gift.name}
                                    style={{
                                        maxHeight: '80%',
                                        maxWidth: '80%',
                                        borderRadius: '8px',
                                        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                                        filter: isBlurry ? 'blur(3px)' : 'none',
                                        transition: 'filter 0.3s ease-in-out'
                                    }}
                                />
                            ) : (
                                <div style={{ height: itemHeight }} />
                            )}
                        </Box>
                    ))}
                </motion.div>
            </Box>

            <Button
                onClick={spin}
                disabled={isSpinning}
                sx={{
                    mt: 2,
                    px: 4,
                    py: 1,
                    borderRadius: '999px',
                    background: 'var(--toggle-on)',
                    color: 'var(--on-primary)',
                    fontWeight: 'bold',
                    '&:hover': {
                        background: 'var(--accent-hover)',
                    },
                }}
            >
                {isSpinning ? 'Spinning...' : 'Spin'}
            </Button>

            {selectedGift && isSpinning === false && (
                <>
                    <Typography sx={{ mt: 2 }} variant="subtitle1">
                        🎁 You got: <strong>{selectedGift.name}</strong>!
                    </Typography>
                    <Button
                        onClick={() => handleGoToPresent(selectedGift)}
                        sx={{
                            mt: 1,
                            borderRadius: '20px',
                            backgroundColor: 'var(--primary)',
                            color: 'var(--on-primary)',
                            fontWeight: 'bold',
                            px: 3,
                            textTransform: 'none',
                            '&:hover': {
                                backgroundColor: 'var(--accent-hover)',
                            }
                        }}
                    >
                        🧭 Go to Present
                    </Button>
                </>
            )}

        </Box>
    );
}

export default GiftSpinner;
