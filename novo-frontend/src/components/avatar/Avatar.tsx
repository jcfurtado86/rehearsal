import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations, useFBX } from "@react-three/drei";
import * as THREE from "three";
import { getLipsyncManager, VISEMES, type VisemeValue } from "@/lib/lipsync";

interface AvatarProps {
    position?: [number, number, number];
    scale?: number;
}

/**
 * Set of vowel viseme strings — vowels get slower smoothing for
 * more natural mouth movement (matching the reference demo).
 */
const VOWEL_VISEMES = new Set<VisemeValue>([
    VISEMES.aa, VISEMES.E, VISEMES.I, VISEMES.O, VISEMES.U,
]);

export function Avatar({ position = [0, -3.5, 5], scale = 3 }: AvatarProps) {
    const { scene } = useGLTF("/models/674d75af3c0313725248ed0d.glb");
    const { animations: idleAnimation } = useFBX("/animations/Idle.fbx");
    const group = useRef<THREE.Group>(null);
    const { actions } = useAnimations(idleAnimation, group);
    const [isBlinking, setIsBlinking] = useState(false);
    const skinnedMeshesRef = useRef<THREE.SkinnedMesh[]>([]);
    const visemeLogRef = useRef<VisemeValue | null>(null);
    const visemeLogAtRef = useRef(0);
    const managerReadyLoggedRef = useRef(false);

    useEffect(() => {
        const meshes: THREE.SkinnedMesh[] = [];
        const morphTargetNames = new Set<string>();
        scene.traverse((child) => {
            if (child instanceof THREE.SkinnedMesh && child.morphTargetDictionary) {
                meshes.push(child);
                Object.keys(child.morphTargetDictionary).forEach((name) => morphTargetNames.add(name));
            }
        });
        skinnedMeshesRef.current = meshes;

        const visemeTargets = Object.values(VISEMES);
        const missingVisemes = visemeTargets.filter((target) => !morphTargetNames.has(target));

        console.log("[Lipsync][Avatar] Morph target scan", {
            meshCount: meshes.length,
            totalMorphTargets: morphTargetNames.size,
            missingVisemeCount: missingVisemes.length,
            missingVisemes,
        });
    }, [scene]);

    useEffect(() => {
        const idleAction = actions.Idle || actions[Object.keys(actions)[0]];
        if (idleAction) {
            idleAction.reset().fadeIn(0.5).play();
        }
        return () => {
            if (idleAction) {
                idleAction.fadeOut(0.5);
            }
        };
    }, [actions]);

    useEffect(() => {
        let blinkTimeout: ReturnType<typeof setTimeout>;
        const scheduleBlink = () => {
            blinkTimeout = setTimeout(() => {
                setIsBlinking(true);
                setTimeout(() => {
                    setIsBlinking(false);
                    scheduleBlink();
                }, 200);
            }, THREE.MathUtils.randInt(2000, 5000));
        };
        scheduleBlink();
        return () => clearTimeout(blinkTimeout);
    }, []);

    const lerpMorphTarget = (target: string, value: number, speed: number) => {
        skinnedMeshesRef.current.forEach((mesh) => {
            const index = mesh.morphTargetDictionary?.[target];
            if (index !== undefined && mesh.morphTargetInfluences) {
                mesh.morphTargetInfluences[index] = THREE.MathUtils.lerp(
                    mesh.morphTargetInfluences[index],
                    value,
                    speed
                );
            }
        });
    };

    useFrame(() => {
        // Blinking
        lerpMorphTarget("eyeBlinkLeft", isBlinking ? 1 : 0, 0.5);
        lerpMorphTarget("eyeBlinkRight", isBlinking ? 1 : 0, 0.5);

        // LIPSYNC
        // getLipsyncManager() returns null on SSR or before the library loads.
        // Once loaded and connectAudio() was called, processAudio() analyses
        // the current audio buffer and updates the viseme.
        const mgr = getLipsyncManager();
        if (!mgr) {
            if (!managerReadyLoggedRef.current) {
                console.log("[Lipsync][Avatar] Lipsync manager not ready yet");
                managerReadyLoggedRef.current = true;
            }
            return;
        }

        if (managerReadyLoggedRef.current) {
            console.log("[Lipsync][Avatar] Lipsync manager became available");
            managerReadyLoggedRef.current = false;
        }

        mgr.processAudio();
        const currentViseme = mgr.viseme as VisemeValue;
        const features = (mgr as { features?: { volume?: number; centroid?: number } }).features;

        const now = performance.now();
        if (visemeLogRef.current !== currentViseme && now - visemeLogAtRef.current > 120) {
            visemeLogRef.current = currentViseme;
            visemeLogAtRef.current = now;
            console.log("[Lipsync][Avatar] Viseme changed", {
                viseme: currentViseme,
                volume: features?.volume ?? null,
                centroid: features?.centroid ?? null,
            });
        }

        const isVowel = VOWEL_VISEMES.has(currentViseme);

        // Smoothing values from the reference demo
        lerpMorphTarget(currentViseme, 1, isVowel ? 0.2 : 0.4);

        Object.values(VISEMES).forEach((v) => {
            if (v !== currentViseme) {
                lerpMorphTarget(v, 0, isVowel ? 0.1 : 0.2);
            }
        });
    });

    return (
        <group position={position} scale={scale} dispose={null} ref={group}>
            <primitive object={scene} />
        </group>
    );
}

useGLTF.preload("/models/674d75af3c0313725248ed0d.glb");
