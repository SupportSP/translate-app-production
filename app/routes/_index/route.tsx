import type { LoaderFunctionArgs } from "react-router";
import { redirect, Form, useLoaderData } from "react-router";

import { login } from "../../shopify.server";

import styles from "./styles.module.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);

  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  return { showForm: Boolean(login) };
};

export default function App() {
  const { showForm } = useLoaderData<typeof loader>();

  return (
    <div className={styles.index}>
      <div className={styles.content}>
        <h1 className={styles.heading}>Translate app</h1>
        <p className={styles.text}>
          Translate your Shopify storefront content and keep every locale in
          sync.
        </p>
        {showForm && (
          <Form className={styles.form} method="post" action="/auth/login">
            <label className={styles.label}>
              <span>Shop domain</span>
              <input className={styles.input} type="text" name="shop" />
              <span>e.g: my-shop-domain.myshopify.com</span>
            </label>
            <button className={styles.button} type="submit">
              Log in
            </button>
          </Form>
        )}
        <ul className={styles.list}>
          <li>
            <strong>Every locale in one place</strong>. Manage translations for
            your published languages without leaving the Shopify admin.
          </li>
          <li>
            <strong>Stays in sync</strong>. Content changes are picked up so
            translations don&apos;t drift from the source.
          </li>
          <li>
            <strong>Plans that fit</strong>. Pick a plan from inside the app and
            change it whenever your catalogue grows.
          </li>
        </ul>
      </div>
    </div>
  );
}
