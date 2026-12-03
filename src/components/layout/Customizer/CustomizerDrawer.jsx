import { useDispatch, useSelector } from 'react-redux';
import { RotateCcw } from 'lucide-react';
import Button from '@/components/common/Button';
import Drawer from '@/components/common/Drawer';
import { selectCustomizerOpen, setCustomizerOpen } from '@/app/slices/uiSlice';
import { useAppearance } from '@/hooks/useAppearance';
import ThemeCustomizer from './ThemeCustomizer';

/** Slide-over "Customize" panel opened from the header palette button. */
const CustomizerDrawer = () => {
  const dispatch = useDispatch();
  const open = useSelector(selectCustomizerOpen);
  const { reset } = useAppearance();
  const close = () => dispatch(setCustomizerOpen(false));

  return (
    <Drawer
      open={open}
      onClose={close}
      size="sm"
      title="Customize"
      subtitle="Personalize your dashboard experience."
      footer={
        <>
          <Button variant="ghost" icon={RotateCcw} onClick={reset}>
            Reset to defaults
          </Button>
          <Button onClick={close}>Done</Button>
        </>
      }
    >
      <ThemeCustomizer />
    </Drawer>
  );
};

export default CustomizerDrawer;
