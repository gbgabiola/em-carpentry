DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cms_api') THEN
    REVOKE INSERT, DELETE, TRUNCATE, REFERENCES, TRIGGER ON cms.site_deployment FROM cms_api;
    GRANT SELECT, UPDATE ON cms.site_deployment TO cms_api;
  END IF;
END $$;
