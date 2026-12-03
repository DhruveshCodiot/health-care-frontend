import { Form, Formik } from 'formik';
import { Link } from 'react-router-dom';
import { LogIn, Mail } from 'lucide-react';
import Button from '@/components/common/Button';
import { FormAlert, FormInput, FormPasswordInput } from '@/components/form';
import { ROUTES } from '@/constants/routes';
import { loginInitialValues, loginSchema } from '../authValidation';
import styles from './Auth.module.css';

/**
 * Password step of sign-in. Presentational + validation; submission lives in the page.
 * @param {{ onSubmit: (values, helpers) => Promise<void>, notice?: string }} props
 */
const LoginForm = ({ onSubmit, notice }) => (
  <Formik initialValues={loginInitialValues} validationSchema={loginSchema} onSubmit={onSubmit}>
    {({ isSubmitting, status }) => (
      <Form className={styles.form} noValidate>
        {notice && <FormAlert type="info">{notice}</FormAlert>}

        <FormInput
          name="email"
          type="email"
          label="Email"
          placeholder="you@practice.com"
          autoComplete="username"
          icon={Mail}
          required
          autoFocus
        />
        <FormPasswordInput
          name="password"
          label="Password"
          placeholder="Enter your password"
          required
        />

        <div className={styles.inlineRow}>
          <span />
          <Link to={ROUTES.FORGOT_PASSWORD} className={styles.link}>
            Forgot Password?
          </Link>
        </div>

        <FormAlert>{status?.error}</FormAlert>

        <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={LogIn}>
          Sign In
        </Button>

        <p className={styles.switch}>
          Accounts are created by invitation from your practice administrator.
        </p>
      </Form>
    )}
  </Formik>
);

export default LoginForm;
